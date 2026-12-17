import random

import pytest

from test_send import NOW, SETTINGS, _status, make_leads, schedule_approved, world  # noqa: F401  (world is a fixture)


@pytest.fixture(autouse=True)
def _ms_hosts(monkeypatch):
    """glowM* domains are Microsoft, everything else Google; no DNS."""
    import gtm.send as send

    host = lambda d: "microsoft" if d.startswith("glowM") else "google"
    monkeypatch.setattr(send, "mail_host", host)
    monkeypatch.setattr("gtm.mailhost.mail_host", host)
    real = send.setting
    yield
    send.setting = real


def _run(db, mb, cap):
    import gtm.send as send

    send.setting = lambda key, db=None: cap if key == "cap_microsoft_day" else False
    return schedule_approved(db, mb, NOW, SETTINGS.__class__.from_env({"RAMP_START": "40", "DAILY_CAP": "40"}), random.Random(1))


def _ms(db, bid, mb, n, offset, **kw):
    ls = make_leads(db, bid, mb, n, offset=offset, **kw)
    for i, l in enumerate(ls):  # glowM<k>.com is Microsoft in the stubbed host lookup
        db.table("leads").update({"owner_email": f"dana@glowM{offset + i}.com"}).eq("id", l["id"]).execute()
    return ls


@pytest.mark.db
def test_cap_limits_microsoft_but_not_google(world):
    db, bid, mb = world
    ms = _ms(db, bid, mb, 4, 0, touch_status="approved")
    g = make_leads(db, bid, mb, 2, offset=10, touch_status="approved")
    assert _run(db, mb, 2) == 4
    assert sorted(_status(db, l["id"]) for l in ms) == ["approved", "approved", "scheduled", "scheduled"]
    assert all(_status(db, l["id"]) == "scheduled" for l in g)


@pytest.mark.db
def test_microsoft_sent_earlier_today_counts(world):
    db, bid, mb = world
    _ms(db, bid, mb, 1, 0, status="sent", touch_status="sent", sent_at=NOW.isoformat())
    ms = _ms(db, bid, mb, 2, 10, touch_status="approved")
    assert _run(db, mb, 2) == 1
    assert sorted(_status(db, l["id"]) for l in ms) == ["approved", "scheduled"]


@pytest.mark.db
def test_cap_zero_is_no_limit(world):
    db, bid, mb = world
    ms = _ms(db, bid, mb, 4, 0, touch_status="approved")
    assert _run(db, mb, 0) == 4
    assert all(_status(db, l["id"]) == "scheduled" for l in ms)


@pytest.mark.db
def test_touch_two_to_microsoft_is_not_limited(world):
    db, bid, mb = world
    ms = _ms(db, bid, mb, 3, 0, status="sent", touch_no=2, touch_status="approved")
    assert _run(db, mb, 1) == 3
    assert all(_status(db, l["id"], 2) == "scheduled" for l in ms)
