from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest

import gtm.neverbounce as nbm
import gtm.select as sel
from gtm.budget import BudgetExceeded
from gtm.neverbounce import NeverBounceError, nb_check, neverbounce_passes
from gtm.zerobounce import ZeroBounceError


@pytest.fixture
def logs(monkeypatch):
    out = []
    monkeypatch.setattr(nbm, "log_cost", lambda *a, **k: out.append((a, k)))
    monkeypatch.setattr(nbm.budget, "require", lambda *a, **k: None)
    return out


def ok(result="valid", **kw):
    return lambda email, key: (200, {"status": "success", "result": result, "flags": ["has_dns"], "execution_time": 100, "credits_info": {"paid_credits_remaining": 9}, **kw})


def test_valid_reply_is_returned_and_one_unit_logged(logs):
    r = nb_check("dana@glow.com", http=ok(), key="k")
    assert r["result"] == "valid" and r["flags"] == ["has_dns"] and r["checked_at"]
    (args, kw), = logs
    assert args[:3] == ("neverbounce", 1, None) and "glow.com" in kw["note"] and "paid_credits_remaining" in kw["note"] and "dana@" not in kw["note"]


@pytest.mark.parametrize("reply", [
    (500, {}), (429, {"status": "throttle_triggered"}), (200, {"status": "auth_failure"}), (200, {}),
    (200, {"status": "success", "result": "mystery"}), (200, {"status": "success"}),
])
def test_anything_but_a_clean_success_is_an_error(logs, reply):
    with pytest.raises(NeverBounceError):
        nb_check("dana@glow.com", http=lambda e, k: reply, key="k")


def test_error_messages_never_hold_the_key(logs):
    with pytest.raises(NeverBounceError) as e:
        nb_check("dana@glow.com", http=lambda e, k: (500, {"message": "secret-key"}), key="secret-key")
    assert "secret-key" not in str(e.value)


def test_no_key_is_an_error_and_makes_no_call(logs, monkeypatch):
    monkeypatch.setattr(nbm, "get_settings", lambda: SimpleNamespace(neverbounce_api_key=""))
    with pytest.raises(NeverBounceError):
        nb_check("dana@glow.com", http=lambda e, k: pytest.fail("no call without a key"))


def test_the_daily_cap_stops_the_call(monkeypatch):
    def over(*a, **k):
        raise BudgetExceeded("cap")

    monkeypatch.setattr(nbm.budget, "require", over)
    with pytest.raises(BudgetExceeded):
        nb_check("dana@glow.com", http=lambda e, k: pytest.fail("capped"), key="k")


@pytest.mark.parametrize("result,host,passes", [("valid", "google", True), ("valid", "gateway", True), ("catchall", "google", True), ("catchall", "microsoft", True),
                                                ("catchall", "gateway", False), ("invalid", "google", False), ("disposable", "google", False), ("unknown", "google", False)])
def test_the_pass_rule_and_the_recheck(monkeypatch, result, host, passes):
    monkeypatch.setattr(nbm, "nb_check", lambda email: {"result": result})
    monkeypatch.setattr(nbm, "mail_host", lambda domain: host)
    assert neverbounce_passes("dana@glow.com") is passes


def test_an_error_fails_the_recheck(monkeypatch):
    def boom(email):
        raise NeverBounceError("down")

    monkeypatch.setattr(nbm, "nb_check", boom)
    assert neverbounce_passes("dana@glow.com") is False


# ---- run_select with a fake db: no network, no real rows ----

class Q:
    def __init__(self, db, name):
        self.db, self.name, self.patch = db, name, None

    def select(self, *_):
        return self

    def eq(self, k, v):
        self.key = v
        return self

    def update(self, patch):
        self.patch = patch
        return self

    def execute(self):
        if self.patch is not None:
            self.db.updates.append((self.key, self.patch))
        return SimpleNamespace(data=self.db.rows if self.patch is None and self.name == "leads" else [])


class FakeDB:
    def __init__(self, rows):
        self.rows, self.updates = rows, []

    def table(self, name):
        return Q(self, name)


SIG = {"current_signal": None, "relevant_handoff": {"text": "Phone only booking."}}


def lead(i, **kw):
    return {"id": i, "status": "signalled", "owner_email": f"dana@glow{i}.com", "email_verified": True, "domain": f"glow{i}.com", "name": "Glow",
            "vector": "capacity", "signal_led": False, "signal": SIG, "owner_title": "Owner", **kw}


def zb_valid(e):
    return {"status": "valid", "sub_status": "", "checked_at": "zt"}


def run(monkeypatch, rows, nb, zb=zb_valid, mode="shadow"):
    monkeypatch.setattr(sel, "_blocklists", lambda db: (set(), set()))
    monkeypatch.setattr(sel, "setting", lambda k, db=None: mode)
    db = FakeDB(rows)
    n = sel.run_select(db, lambda s, p: {"reason": "ok"}, "b", nb=nb, zb=zb)
    return n, dict(db.updates)


def test_valid_and_open_catchall_are_selected_and_the_answer_is_saved(monkeypatch):
    monkeypatch.setattr(nbm, "mail_host", lambda domain: "gateway" if domain == "glow3.com" else "google")
    answers = {"dana@glow1.com": "valid", "dana@glow2.com": "invalid", "dana@glow3.com": "catchall", "dana@glow4.com": "disposable", "dana@glow5.com": "unknown", "dana@glow6.com": "catchall"}
    n, up = run(monkeypatch, [lead(i) for i in range(1, 7)], lambda e: {"result": answers[e], "flags": ["f"], "checked_at": "t"})
    assert n == 2 and up[1]["status"] == "selected" and (up[1]["nb_result"], up[1]["nb_flags"], up[1]["nb_checked_at"]) == ("valid", ["f"], "t")
    assert up[6]["status"] == "selected" and up[6]["nb_result"] == "catchall"  # a catch-all off a filter host passes
    assert [up[i]["reject_reason"] for i in (2, 3, 4, 5)] == ["nb_invalid", "nb_catchall", "nb_disposable", "nb_unknown"]  # 3 is a catch-all behind a filter
    assert all("status" not in up[i] for i in (2, 3, 4, 5))  # stay signalled


def test_a_saved_valid_or_catchall_answer_is_reused_without_a_second_charge(monkeypatch):
    monkeypatch.setattr(nbm, "mail_host", lambda domain: "google")
    n, up = run(monkeypatch, [lead(1, nb_result="catchall", nb_flags=["f"], nb_checked_at="t0")], lambda e: pytest.fail("no second charge"))
    assert n == 1 and up[1]["status"] == "selected" and up[1]["nb_checked_at"] == "t0"


def test_error_leaves_the_lead_untouched_for_the_next_select(monkeypatch):
    def down(e):
        raise NeverBounceError("down")

    with pytest.raises(RuntimeError, match="all 1 checks failed"):  # every check failed: the job fails loudly (autopilot shows errors and retries)
        run(monkeypatch, [lead(1)], down)


def test_some_failed_checks_are_reported_not_silent(monkeypatch, capsys):
    def flaky(e):
        if e == "dana@glow2.com":
            raise NeverBounceError("temp")
        return {"result": "valid", "flags": [], "checked_at": "t"}

    n, up = run(monkeypatch, [lead(1), lead(2)], flaky)
    assert n == 1 and 2 not in up and "1 NeverBounce checks failed" in capsys.readouterr().err


def test_cap_stops_further_checks_but_not_the_pass(monkeypatch):
    calls = []

    def capped(e):
        calls.append(e)
        raise BudgetExceeded("cap", "daily")

    assert run(monkeypatch, [lead(1), lead(2)], capped) == (0, {}) and len(calls) == 1


def test_a_lead_already_rejected_by_neverbounce_is_not_checked_again(monkeypatch):
    n, up = run(monkeypatch, [lead(1, nb_result="invalid")], lambda e: pytest.fail("no second charge"))
    assert n == 0 and up == {1: {"reject_reason": "nb_invalid"}}


# ---- the ZeroBounce step (bounce rate v2) ----

def nb_says(result):
    return lambda e: {"result": result, "flags": [], "checked_at": "t"}


def zb_says(*statuses):
    answers = dict(zip([f"dana@glow{i}.com" for i in range(1, len(statuses) + 1)], statuses))
    return lambda e: {"status": answers[e], "sub_status": "s", "checked_at": "zt"}


def ago(days):
    return (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()


def test_shadow_keeps_the_old_rule_and_saves_the_zb_verdict(monkeypatch):
    monkeypatch.setattr(nbm, "mail_host", lambda domain: "google")
    n, up = run(monkeypatch, [lead(1)], nb_says("valid"), zb_says("catch-all"))
    assert n == 1 and up[1]["status"] == "selected" and (up[1]["zb_status"], up[1]["zb_sub_status"], up[1]["zb_checked_at"]) == ("catch-all", "s", "zt")


@pytest.mark.parametrize("mode", ["shadow", "enforce"])
def test_a_zb_hard_negative_rejects_in_both_modes(monkeypatch, mode):
    monkeypatch.setattr(nbm, "mail_host", lambda domain: "google")
    n, up = run(monkeypatch, [lead(1), lead(2)], nb_says("valid"), zb_says("invalid", "do_not_mail"), mode)
    assert n == 0 and [up[i]["reject_reason"] for i in (1, 2)] == ["zb_invalid", "zb_do_not_mail"]
    assert all("status" not in up[i] and up[i]["nb_result"] == "valid" for i in (1, 2))


def test_enforce_holds_catch_all_and_unknown_and_trusts_zb_valid(monkeypatch):
    monkeypatch.setattr(nbm, "mail_host", lambda domain: "gateway")
    nb = lambda e: {"result": "unknown" if e == "dana@glow3.com" else "catchall", "flags": [], "checked_at": "t"}
    n, up = run(monkeypatch, [lead(i) for i in range(1, 5)], nb, zb_says("catch-all", "unknown", "valid", "valid"), "enforce")
    assert [up[i]["reject_reason"] for i in (1, 2)] == ["zb_catch_all", "zb_unknown"]
    assert n == 2 and up[3]["status"] == up[4]["status"] == "selected"  # NB unknown / catchall behind a gateway no longer blocks


def test_enforce_nb_invalid_never_calls_zb(monkeypatch):
    n, up = run(monkeypatch, [lead(1)], nb_says("invalid"), lambda e: pytest.fail("no ZB call"), "enforce")
    assert n == 0 and up[1]["reject_reason"] == "nb_invalid"


def test_a_fresh_saved_zb_valid_is_reused_and_a_stale_one_rechecked(monkeypatch):
    calls = []
    zb = lambda e: calls.append(e) or {"status": "valid", "sub_status": "", "checked_at": "zt"}
    rows = [lead(1, zb_status="valid", zb_checked_at=ago(1)), lead(2, zb_status="valid", zb_checked_at=ago(3))]
    n, up = run(monkeypatch, rows, nb_says("valid"), zb, "enforce")
    assert n == 2 and calls == ["dana@glow2.com"] and up[2]["zb_checked_at"] == "zt"


def test_a_saved_zb_hard_negative_is_not_charged_again(monkeypatch):
    n, up = run(monkeypatch, [lead(1, zb_status="spamtrap", zb_checked_at=ago(30))], nb_says("valid"), lambda e: pytest.fail("no second charge"))
    assert n == 0 and up[1]["reject_reason"] == "zb_spamtrap"


def test_zb_cap_stops_further_checks_and_leads_wait_with_the_nb_answer_saved(monkeypatch):
    calls = []

    def capped(e):
        calls.append(e)
        raise BudgetExceeded("cap", "daily")

    n, up = run(monkeypatch, [lead(1), lead(2)], nb_says("valid"), capped, "enforce")
    assert n == 0 and len(calls) == 1
    assert up == {i: {"nb_result": "valid", "nb_flags": [], "nb_checked_at": "t"} for i in (1, 2)}  # no reject_reason, no status


def test_every_zb_check_failing_raises(monkeypatch):
    def down(e):
        raise ZeroBounceError("down")

    with pytest.raises(RuntimeError, match="ZeroBounce: all 2 checks failed"):
        run(monkeypatch, [lead(1), lead(2)], nb_says("valid"), down)


def test_with_neverbounce_off_zerobounce_alone_decides_and_neverbounce_is_never_called(monkeypatch):
    monkeypatch.setattr(sel, "_blocklists", lambda db: (set(), set()))
    monkeypatch.setattr(sel, "setting", lambda k, db=None: {"zb_gate_mode": "shadow", "nb_enabled": False}[k])
    verdict = {"dana@glow1.com": "valid", "dana@glow2.com": "catch-all", "dana@glow3.com": "unknown", "dana@glow4.com": "invalid"}
    db = FakeDB([lead(i) for i in range(1, 5)])
    n = sel.run_select(db, lambda s, p: {"reason": "ok"}, "b", nb=lambda e: pytest.fail("NeverBounce must not be called"),
                       zb=lambda e: {"status": verdict[e], "sub_status": "", "checked_at": "zt"})
    up = dict(db.updates)
    assert n == 1 and up[1]["status"] == "selected" and up[1]["zb_status"] == "valid" and "nb_result" not in up[1]
    assert [up[i]["reject_reason"] for i in (2, 3, 4)] == ["zb_catch_all", "zb_unknown", "zb_invalid"] and all("status" not in up[i] for i in (2, 3, 4))


def test_credits_left_is_read_from_the_reply_and_none_when_it_is_not_said(logs):
    assert nb_check("dana@glow.com", http=lambda e, k: (200, {"status": "success", "result": "valid", "credits_info": {"paid_credits_remaining": 4, "free_credits_remaining": 2}}), key="k")["credits_left"] == 6
    assert nb_check("dana@glow.com", http=ok(), key="k")["credits_left"] is None  # only the paid figure came back


def test_nb_switch_turns_neverbounce_off_for_good_when_the_credits_are_out(monkeypatch):
    seen = []
    import gtm.settings_store as ss
    monkeypatch.setattr(ss, "set_setting", lambda db, k, v: seen.append((k, v)))
    assert not nbm.nb_switch(None, None) and not nbm.nb_switch(None, 11) and not nbm.nb_switch(None, None, "check failed: http 200, status 'general_failure'") and seen == []
    assert nbm.nb_switch(None, 10) and nbm.nb_switch(None, 0) and nbm.nb_switch(None, None, "check failed: http 200, status 'auth_failure', out of credits")
    assert seen == [("nb_enabled", False)] * 3


def test_select_switches_to_zerobounce_alone_when_the_last_credits_go(monkeypatch):
    monkeypatch.setattr(sel, "_blocklists", lambda db: (set(), set()))
    monkeypatch.setattr(sel, "setting", lambda k, db=None: {"zb_gate_mode": "shadow", "nb_enabled": True}[k])
    flipped, nb_calls = [], []
    monkeypatch.setattr(sel, "nb_switch", lambda db, left, err="": (flipped.append(left) or left is not None and left <= 10))
    def nb(e):
        nb_calls.append(e)
        return {"result": "valid", "flags": [], "checked_at": "t", "credits_left": 5 if len(nb_calls) == 1 else 99}
    db = FakeDB([lead(1), lead(2)])
    n = sel.run_select(db, lambda s, p: {"reason": "ok"}, "b", nb=nb, zb=lambda e: {"status": "valid" if "glow1" in e else "catch-all", "sub_status": "", "checked_at": "zt"})
    up = dict(db.updates)
    assert nb_calls == ["dana@glow1.com"]  # lead 2 never reaches NeverBounce
    assert n == 1 and up[1]["status"] == "selected" and up[2]["reject_reason"] == "zb_catch_all"  # ZeroBounce alone now decides lead 2
