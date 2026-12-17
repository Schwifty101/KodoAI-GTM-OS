"""Send guards without a database: a fake db records touch updates; _touches and the blocklists are patched."""
import random
from datetime import datetime, timezone

import pytest

from gtm import send
from gtm.config import Settings

NOW = datetime(2026, 12, 9, 14, 0, tzinfo=timezone.utc)  # Wednesday 08:00 Chicago
SETTINGS = Settings.from_env({"RAMP_START": "10", "RAMP_STEP": "1", "DAILY_CAP": "40"})


class Q:
    def __init__(self, db, patch):
        self.db, self.patch = db, patch

    def update(self, patch):
        return Q(self.db, patch)

    def eq(self, col, val):
        if col == "id":
            self.id = val
        return self

    def execute(self):
        self.db.updates.append(self.patch)
        self.db.ids.append(getattr(self, "id", None))
        return type("R", (), {"data": [{"id": 1}]})()


class DB:
    def __init__(self):
        self.updates, self.ids = [], []

    def table(self, name):
        return Q(self, None)


class Gmail:
    pass


def touch(i, email, scheduled_for, touch_no=1, status="scheduled", **kw):
    return {"id": i, "lead_id": i, "touch_no": touch_no, "status": status, "scheduled_for": scheduled_for, "send_at": "2026-12-09T13:55:00+00:00",
            "approved_at": f"2026-12-0{i}", "subject": "s", "body": "b", "gmail_thread_id": None,
            "leads": {"status": "drafted", "tz": "America/Chicago", "owner_email": email, "domain": email.split("@")[1]}, **kw}


@pytest.fixture
def fake(monkeypatch):
    rows = {}
    monkeypatch.setattr(send, "_touches", lambda db, mb, status, since=None: [t for t in rows.get("all", []) if t["status"] == status])
    monkeypatch.setattr(send, "_blocklists", lambda db: (set(), set()))
    monkeypatch.setattr(send, "blocked_reason", lambda *a: None)
    monkeypatch.setattr(send, "create_draft", lambda *a: "d1")
    monkeypatch.setattr(send, "draft_thread_id", lambda *a: "th")
    monkeypatch.setattr(send, "send_draft", lambda *a: "th")
    monkeypatch.setattr(send, "label_id", lambda svc: None)
    monkeypatch.setattr(send, "thread_messages", lambda *a: [])
    return rows


def _send(fake, db, touches, recheck):
    fake["all"] = touches
    return send.send_scheduled(db, lambda a: Gmail(), {"id": "m", "address": "a@b.c"}, NOW, SETTINGS, recheck=recheck)


def test_a_parked_touch_is_rechecked_and_a_pass_resets_the_date(fake, monkeypatch):
    monkeypatch.setattr(send, "_email_risk", lambda t: 0)
    db, seen = DB(), []
    out = _send(fake, db, [touch(1, "a@x.com", "2026-11-24")], lambda db, lid, e: seen.append((lid, e)) and None)  # parked 15 days (the limit is 14)
    assert out["sent"] == 1 and seen == [(1, "a@x.com")] and {"scheduled_for": "2026-12-09"} in db.updates


@pytest.mark.parametrize("problem", ["email_stale", "zb_invalid"])
def test_a_failed_recheck_holds_the_touch_with_its_problem(fake, monkeypatch, problem):
    monkeypatch.setattr(send, "_email_risk", lambda t: 0)
    db = DB()
    out = _send(fake, db, [touch(1, "a@x.com", "2026-11-24")], lambda db, lid, e: problem)
    assert out == {"held": 1} and db.updates[0] == {"status": "held", "problems": [problem], "approved_at": None}


def test_a_checker_error_fails_closed_and_leaves_it_scheduled(fake, monkeypatch):
    monkeypatch.setattr(send, "_email_risk", lambda t: 0)
    def boom(db, lid, e):
        raise RuntimeError("out of credits")
    db = DB()
    out = _send(fake, db, [touch(1, "a@x.com", "2026-11-24")], boom)
    assert out == {"recheck_error": 1} and db.updates == []


def test_fresh_touches_and_follow_ups_are_never_rechecked(fake, monkeypatch):
    monkeypatch.setattr(send, "_email_risk", lambda t: 0)
    def never(db, lid, e):
        raise AssertionError("re-checked")
    db = DB()
    out = _send(fake, db, [touch(1, "a@x.com", "2026-11-25"), touch(2, "b@x.com", "2026-11-01", touch_no=2, leads={"status": "sent", "tz": "America/Chicago", "owner_email": "b@x.com", "domain": "x.com"})], never)
    assert out["sent"] == 2  # parked exactly 14 days: not yet re-checked


def test_a_risky_host_is_counted(fake, monkeypatch):
    monkeypatch.setattr(send, "_email_risk", lambda t: 2)
    assert _send(fake, DB(), [touch(1, "a@x.com", "2026-12-08")], None)["risky"] == 1


def test_schedule_order_puts_google_before_gateway_and_follow_ups_first(fake, monkeypatch):
    hosts = {"gw.com": "gateway", "g.com": "google", "o.com": "other", "none.com": "none"}
    monkeypatch.setattr(send, "risk", lambda d: {"gateway": 2, "google": 0, "other": 1, "none": 2}[hosts[d]])
    monkeypatch.setattr(send, "today_allowance", lambda *a: 10)
    monkeypatch.setattr(send, "setting", lambda key, db=None: 0)  # fake DB has no settings table: Microsoft cap off
    monkeypatch.setattr(send, "pick_slot", lambda last, tz, rng: last.replace(minute=last.minute + 3) if last.minute < 50 else None)
    approved = [touch(i, e, "2026-12-09", status="approved", approved_at=f"2026-12-09T0{i}") for i, e in enumerate(["x@gw.com", "x@o.com", "x@g.com", "x@none.com"], 1)]
    approved.append(touch(5, "x@gw.com", "2026-12-09", touch_no=2, status="approved", leads={"status": "sent", "tz": "America/Chicago", "owner_email": "x@gw.com", "domain": "gw.com"}))
    fake["all"] = approved
    db = DB()
    assert send.schedule_approved(db, {"id": "m"}, NOW, SETTINGS, random.Random(1)) == 5
    assert db.ids == [5, 3, 2, 1, 4]  # follow-up first, then google, other, then the two risky ones


def _recheck(monkeypatch, zb, nb, mode, nb_on=True):
    calls = []
    monkeypatch.setattr(send, "zb_check", lambda e: {"status": zb, "sub_status": "", "checked_at": "2026-12-09T14:00:00+00:00"})
    monkeypatch.setattr(send, "nb_check", lambda e: calls.append(e) or {"result": nb})
    monkeypatch.setattr(send, "setting", lambda key, db=None: {"zb_gate_mode": mode, "nb_enabled": nb_on}[key])
    db = DB()
    return send.recheck_email(db, 7, "a@x.com"), calls, db


@pytest.mark.parametrize("mode", ["shadow", "enforce"])
@pytest.mark.parametrize("zb", ["invalid", "do_not_mail", "spamtrap", "abuse"])
def test_a_hard_negative_holds_in_both_modes_without_neverbounce(monkeypatch, mode, zb):
    problem, calls, db = _recheck(monkeypatch, zb, "valid", mode)
    assert problem == f"zb_{zb}" and calls == []
    assert db.updates == [{"zb_status": zb, "zb_sub_status": "", "zb_checked_at": "2026-12-09T14:00:00+00:00"}] and db.ids == [7]


@pytest.mark.parametrize("mode", ["shadow", "enforce"])
@pytest.mark.parametrize("zb,problem", [("valid", None), ("catch-all", "email_stale"), ("unknown", "email_stale"), ("invalid", "zb_invalid")])
def test_recheck_with_neverbounce_off_uses_zerobounce_alone(monkeypatch, mode, zb, problem):
    got, calls, db = _recheck(monkeypatch, zb, "valid", mode, nb_on=False)
    assert got == problem and calls == [] and db.updates[0]["zb_status"] == zb  # NeverBounce is never called, whatever zb_gate_mode says


@pytest.mark.parametrize("mode,zb,nb,problem", [
    ("shadow", "catch-all", "valid", None),  # shadow keeps the old NeverBounce rule
    ("shadow", "valid", "unknown", "email_stale"),
    ("enforce", "valid", "catchall", None),
    ("enforce", "valid", "unknown", None),
    ("enforce", "valid", "invalid", "email_stale"),
    ("enforce", "catch-all", "valid", "email_stale"),
    ("enforce", "unknown", "valid", "email_stale"),
])
def test_recheck_follows_the_gate_mode(monkeypatch, mode, zb, nb, problem):
    got, calls, db = _recheck(monkeypatch, zb, nb, mode)
    assert got == problem and calls == ["a@x.com"] and db.updates[0]["zb_status"] == zb


def test_a_recheck_error_propagates(monkeypatch):
    from gtm.zerobounce import ZeroBounceError
    def boom(e):
        raise ZeroBounceError("every key refused")
    monkeypatch.setattr(send, "zb_check", boom)
    with pytest.raises(ZeroBounceError):
        send.recheck_email(DB(), 7, "a@x.com")
