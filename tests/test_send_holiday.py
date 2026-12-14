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
