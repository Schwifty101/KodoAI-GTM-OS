from datetime import datetime, timezone

from gtm import send
from gtm.settings_store import DEFAULTS


def test_holiday_range(monkeypatch):
    vals = {"send_pause_from": "2026-12-20", "send_pause_to": "2027-01-04"}
    monkeypatch.setattr(send, "setting", lambda k, db=None: vals[k])
    f = lambda d: send._holiday(None, datetime.fromisoformat(d).replace(tzinfo=timezone.utc))
    assert not f("2026-12-19T12:00") and f("2026-12-20T12:00") and f("2027-01-04T20:00") and not f("2027-01-05T12:00")
    vals["send_pause_to"] = ""
    assert not f("2026-12-25T12:00")
    assert DEFAULTS["send_pause_from"] == ""


def test_order_batch_inside_zone():
    now = datetime(2026, 12, 15, 14, tzinfo=timezone.utc)
    mk = lambda no, b, tz="America/Chicago": {"touch_no": no, "approved_at": "x", "leads": {"batch_no": b, "tz": tz, "owner_email": "a@b.com", "domain": "b.com"}}
    ts = [mk(1, 5), mk(1, None), mk(1, 3), mk(2, 5), mk(1, 4, "America/Los_Angeles"), mk(1, 4)]
    got = [(t["touch_no"], t["leads"]["batch_no"], t["leads"]["tz"][8:11]) for t in sorted(ts, key=lambda t: send._order(t, now))]
    assert got == [(2, 5, "Chi"), (1, 3, "Chi"), (1, 4, "Chi"), (1, 5, "Chi"), (1, None, "Chi"), (1, 4, "Los")]
