from types import SimpleNamespace

import httpx
import pytest

import gtm.zerobounce as zbm
from gtm.budget import CAP_KEYS, BudgetExceeded
from gtm.settings_store import DEFAULTS, _ok
from gtm.zerobounce import ZeroBounceError, zb_check, zb_decision, zb_hard_negative


@pytest.fixture
def logs(monkeypatch):
    out = []
    monkeypatch.setattr(zbm, "log_cost", lambda *a, **k: out.append((a, k)))
    monkeypatch.setattr(zbm.budget, "require", lambda *a, **k: None)
    return out


def ok(status="valid", sub=""):
    return lambda email, key: (200, {"address": email, "status": status, "sub_status": sub})


def test_valid_answer_and_one_cost_row(logs):
    r = zb_check("dana@glow.com", http=ok("valid"), keys=["k1"])
    assert r["status"] == "valid" and r["sub_status"] == "" and r["checked_at"]
    (args, kw), = logs
    assert args[:3] == ("zerobounce", 1, None) and "glow.com" in kw["note"] and "dana" not in kw["note"] and "k1" not in kw["note"]


def test_key_rotation_on_error_reply(logs):
    seen = []

    def http(email, key):
        seen.append(key)
        return (200, {"error": "Invalid API Key or your account ran out of credits"}) if key == "k1" else (200, {"status": "catch-all", "sub_status": "x"})

    r = zb_check("dana@glow.com", http=http, keys=["k1", "k2"])
    assert seen == ["k1", "k2"] and r == {**r, "status": "catch-all", "sub_status": "x"} and len(logs) == 1


def test_non_200_rotates_too(logs):
    r = zb_check("dana@glow.com", http=lambda e, k: (500, {}) if k == "k1" else (200, {"status": "invalid"}), keys=["k1", "k2"])
    assert r["status"] == "invalid" and len(logs) == 1


def test_all_keys_fail_and_error_holds_no_key(logs):
    with pytest.raises(ZeroBounceError) as e:
        zb_check("dana@glow.com", http=lambda e, k: (200, {"error": f"bad {k}"}), keys=["secret1", "secret2"])
    assert "secret1" not in str(e.value) and "secret2" not in str(e.value) and logs == []


def test_no_keys_is_an_error_and_makes_no_call(logs, monkeypatch):
    monkeypatch.setattr(zbm, "get_settings", lambda: SimpleNamespace(zerobounce_keys=()))
    with pytest.raises(ZeroBounceError):
        zb_check("dana@glow.com", http=lambda e, k: pytest.fail("no call without a key"))


def test_http_failure_message_has_no_key(monkeypatch):
    def boom(*a, **k):
        raise httpx.ConnectError("https://api-us.zerobounce.net/v2/validate?api_key=secret-key")

    monkeypatch.setattr(zbm.httpx, "get", boom)
    with pytest.raises(ZeroBounceError) as e:
        zbm._http("dana@glow.com", "secret-key")
    assert "secret-key" not in str(e.value) and e.value.__cause__ is None


def test_unknown_status_is_an_error(logs):
    with pytest.raises(ZeroBounceError):
        zb_check("dana@glow.com", http=ok("mystery"), keys=["k1", "k2"])


def test_daily_cap_stops_before_any_call(monkeypatch):
    def over(*a, **k):
        raise BudgetExceeded("cap")

    monkeypatch.setattr(zbm.budget, "require", over)
    with pytest.raises(BudgetExceeded):
        zb_check("dana@glow.com", http=lambda e, k: pytest.fail("capped"), keys=["k1"])


@pytest.mark.parametrize("status,hard", [("invalid", True), ("abuse", True), ("spamtrap", True), ("do_not_mail", True),
                                         ("valid", False), ("catch-all", False), ("unknown", False), (None, False)])
def test_hard_negative(status, hard):
    assert zb_hard_negative(status) is hard


@pytest.mark.parametrize("zb,nb,passes", [("valid", "valid", True), ("valid", None, True), ("valid", "unknown", True), ("valid", "catchall", True),
                                          ("valid", "invalid", False), ("valid", "disposable", False), ("catch-all", "valid", False),
                                          ("unknown", "valid", False), (None, "valid", False), ("invalid", "valid", False)])
def test_decision(zb, nb, passes):
    assert zb_decision(zb, nb) is passes


def test_settings_and_budget_plumbing():
    assert DEFAULTS["cap_zerobounce_day"] == 300 and CAP_KEYS["zerobounce"] == "cap_zerobounce_day"
    assert DEFAULTS["zb_gate_mode"] == "shadow" and _ok("zb_gate_mode", "shadow") and _ok("zb_gate_mode", "enforce")
    assert not any(_ok("zb_gate_mode", v) for v in ("off", "", "Enforce", 1, True))
    assert DEFAULTS["nb_enabled"] is True and _ok("nb_enabled", False) and not _ok("nb_enabled", "no")
