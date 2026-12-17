from datetime import date

import pytest

import gtm.send as send
from gtm.config import Settings

MB = {"id": "m", "enabled_on": "2026-01-01", "paused": False, "daily_cap": 40}


def _allow(monkeypatch, stored, days=0, step=3, cap="40", mb=MB):
    monkeypatch.setattr(send, "setting", lambda key, db=None: stored)
    monkeypatch.setattr(send, "sending_days", lambda db, mid, d: days)
    s = Settings.from_env({"RAMP_START": "2", "RAMP_STEP": str(step), "DAILY_CAP": cap})
    return send.today_allowance(None, mb, date(2026, 11, 10), s)


def test_stored_zero_uses_settings(monkeypatch):
    assert _allow(monkeypatch, 0) == 2


def test_stored_value_wins(monkeypatch):
    assert _allow(monkeypatch, 12) == 12
    assert _allow(monkeypatch, 12, days=3) == 21


def test_cap_still_limits(monkeypatch):
    assert _allow(monkeypatch, 12, cap="15", days=3) == 15


def test_paused_is_zero(monkeypatch):
    assert _allow(monkeypatch, 12, mb={**MB, "paused": True}) == 0


@pytest.mark.parametrize("bad", [-1, "x"])
def test_invalid_stored_falls_back(bad):
    from gtm import settings_store as ss
    assert not ss._ok("ramp_start", bad)
