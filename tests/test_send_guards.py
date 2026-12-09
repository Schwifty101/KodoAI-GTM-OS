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


def _send(fake, db, touches, checkers):
    fake["all"] = touches
    return send.send_scheduled(db, lambda a: Gmail(), {"id": "m", "address": "a@b.c"}, NOW, SETTINGS, checkers=checkers)


def test_a_parked_touch_is_rechecked_and_a_pass_resets_the_date(fake, monkeypatch):
    monkeypatch.setattr(send, "_email_risk", lambda t: 0)
    db, seen = DB(), []
    out = _send(fake, db, [touch(1, "a@x.com", "2026-11-30")], [lambda e: seen.append(e) or True])
    assert out["sent"] == 1 and seen == ["a@x.com"] and {"scheduled_for": "2026-12-09"} in db.updates


def test_a_failed_recheck_holds_the_touch_as_email_stale(fake, monkeypatch):
    monkeypatch.setattr(send, "_email_risk", lambda t: 0)
    db = DB()
    out = _send(fake, db, [touch(1, "a@x.com", "2026-11-30")], [lambda e: True, lambda e: False])  # every checker must pass
    assert out == {"held": 1} and db.updates[0]["status"] == "held" and db.updates[0]["problems"] == ["email_stale"]


def test_a_checker_error_fails_closed_and_leaves_it_scheduled(fake, monkeypatch):
    monkeypatch.setattr(send, "_email_risk", lambda t: 0)
    def boom(e):
        raise RuntimeError("out of credits")
    db = DB()
    out = _send(fake, db, [touch(1, "a@x.com", "2026-11-30")], [boom])
    assert out == {"recheck_error": 1} and db.updates == []


def test_fresh_touches_and_follow_ups_are_never_rechecked(fake, monkeypatch):
    monkeypatch.setattr(send, "_email_risk", lambda t: 0)
    def never(e):
        raise AssertionError("re-checked")
    db = DB()
    out = _send(fake, db, [touch(1, "a@x.com", "2026-12-05"), touch(2, "b@x.com", "2026-11-01", touch_no=2, leads={"status": "sent", "tz": "America/Chicago", "owner_email": "b@x.com", "domain": "x.com"})], [never])
    assert out["sent"] == 2


def test_a_risky_host_is_counted(fake, monkeypatch):
    monkeypatch.setattr(send, "_email_risk", lambda t: 2)
    assert _send(fake, DB(), [touch(1, "a@x.com", "2026-12-08")], [])["risky"] == 1


def test_schedule_order_puts_google_before_gateway_and_follow_ups_first(fake, monkeypatch):
    hosts = {"gw.com": "gateway", "g.com": "google", "o.com": "other", "none.com": "none"}
    monkeypatch.setattr(send, "risk", lambda d: {"gateway": 2, "google": 0, "other": 1, "none": 2}[hosts[d]])
    monkeypatch.setattr(send, "today_allowance", lambda *a: 10)
    monkeypatch.setattr(send, "pick_slot", lambda last, tz, rng: last.replace(minute=last.minute + 3) if last.minute < 50 else None)
    approved = [touch(i, e, "2026-12-09", status="approved", approved_at=f"2026-12-09T0{i}") for i, e in enumerate(["x@gw.com", "x@o.com", "x@g.com", "x@none.com"], 1)]
    approved.append(touch(5, "x@gw.com", "2026-12-09", touch_no=2, status="approved", leads={"status": "sent", "tz": "America/Chicago", "owner_email": "x@gw.com", "domain": "gw.com"}))
    fake["all"] = approved
    db = DB()
    assert send.schedule_approved(db, {"id": "m"}, NOW, SETTINGS, random.Random(1)) == 5
    assert db.ids == [5, 3, 2, 1, 4]  # follow-up first, then google, other, then the two risky ones


def test_the_recheck_list_is_hunter_then_neverbounce(monkeypatch):
    class Pool:
        def __init__(self, keys): pass
        def verify_email(self, email): return {"verification_status": "valid", "score": 90}
    monkeypatch.setattr(send, "HunterPool", Pool)
    monkeypatch.setattr(send, "nb_check", lambda email: {"result": "catchall"})
    assert [c("a@b.c") for c in send.recheck_checkers(SETTINGS)] == [True, False]  # all() of these fails: the touch is held
