from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path

import base64
import random
from concurrent.futures import ThreadPoolExecutor

import pytest

from support import purge_test_suppression
from gtm.config import Settings
from gtm.db import get_db
from gtm.scrape import new_batch, place_to_lead
from gtm.send import allowance, in_window, is_test_lead, pick_slot, schedule_approved, send_scheduled, send_tick, sending_days, should_pause, window_end

TODAY = date(2026, 11, 10)
NOW = datetime(2026, 11, 10, 14, 0, tzinfo=timezone.utc)  # Tuesday 08:00 in Texas, inside the morning window
SETTINGS = Settings.from_env({"RAMP_START": "2", "RAMP_STEP": "1", "DAILY_CAP": "40", "PAUSE_BOUNCE_RATE": "0.03", "PAUSE_MIN_SENDS": "20"})


def test_allowance_ramps_by_sending_days_then_caps():
    mb = {"enabled_on": "2026-11-10", "paused": False}
    assert [allowance(mb, n, 20, 3, 40) for n in (0, 1, 2, 6, 7, 30)] == [20, 23, 26, 38, 40, 40]


def test_allowance_is_zero_when_never_enabled_or_paused():
    assert allowance({"enabled_on": None, "paused": False}, 5, 20, 3, 40) == 0
    assert allowance({"enabled_on": "2026-11-10", "paused": True}, 5, 20, 3, 40) == 0


def test_a_lower_per_mailbox_cap_wins():
    assert allowance({"enabled_on": "2026-01-01", "paused": False}, 30, 10, 5, 25) == 25


def test_is_test_lead_prefixes():
    assert is_test_lead("TEST_001") and is_test_lead("REHEARSAL_B_1") and not is_test_lead("ChIJabc")


def _sent_days(db, bid, mb, days, prefix="PYB_", offset=0):
    for k, d in enumerate(days):
        at = datetime.combine(TODAY - timedelta(days=d), time(12), tzinfo=timezone.utc).isoformat()
        make_leads(db, bid, mb, 1, status="sent", touch_status="sent", offset=offset + k, prefix=prefix, sent_at=at)


@pytest.mark.db
def test_first_real_send_day_allows_ramp_start(world):
    db, bid, mb = world
    assert allowance(mb, sending_days(db, mb["id"], TODAY), 20, 3, 40) == 20


@pytest.mark.db
def test_second_sending_day_allows_23(world):
    db, bid, mb = world
    _sent_days(db, bid, mb, [1])
    assert allowance(mb, sending_days(db, mb["id"], TODAY), 20, 3, 40) == 23


@pytest.mark.db
def test_a_gap_day_does_not_advance_the_ramp(world):
    db, bid, mb = world
    _sent_days(db, bid, mb, [3, 1, 1], offset=0)  # two sending days with a gap, two sends on one of them
    assert sending_days(db, mb["id"], TODAY) == 2


@pytest.mark.db
def test_today_and_later_sends_are_not_counted(world):
    db, bid, mb = world
    _sent_days(db, bid, mb, [0])
    assert sending_days(db, mb["id"], TODAY) == 0


@pytest.mark.db
def test_rehearsal_sends_do_not_advance_the_ramp(world):
    db, bid, mb = world
    _sent_days(db, bid, mb, [2], prefix="TEST_")
    _sent_days(db, bid, mb, [1], prefix="REHEARSAL_B_", offset=5)
    assert sending_days(db, mb["id"], TODAY) == 0


@pytest.mark.db
def test_ramp_restarts_after_ramp_from(world):
    db, bid, mb = world
    _sent_days(db, bid, mb, [5, 4, 1])
    db.table("mailboxes").update({"ramp_from": (TODAY - timedelta(days=2)).isoformat()}).eq("id", mb["id"]).execute()
    assert sending_days(db, mb["id"], TODAY) == 1


@pytest.mark.parametrize("sent,bounced,complaints,expected", [
    (100, 2, 0, False),   # 2%
    (100, 4, 0, True),    # 4% is over 3%, 4 bounces
    (10, 5, 0, False),    # too few sends to judge a rate
    (10, 0, 1, True),     # any complaint pauses, however few sends
    (0, 0, 0, False),
    (52, 2, 0, False),    # 3.8% but only 2 bounces: not enough to pause (2026-12-09)
    (52, 3, 0, True),     # 3 bounces over 3% and 50 sends
    (40, 4, 0, False),    # 10% but under 50 sends
])
def test_should_pause(sent, bounced, complaints, expected):
    assert should_pause(sent, bounced, complaints, rate=0.03, min_sends=50, min_bounces=3) is expected


class _PauseDb:
    """Records the mailbox update _auto_pause writes."""
    updated = None

    def table(self, name):
        return self

    def update(self, row):
        self.updated = row
        return self

    def eq(self, *a):
        return self

    def execute(self):
        return self


def _sent(n, touch_no=1, bounced=0, start=0):
    """n sent touches, newest first by sent_at; the first `bounced` of them have a bounced lead."""
    return [{"lead_id": f"L{start + i}", "touch_no": touch_no, "sent_at": f"2026-11-09T{23 - i // 60:02d}:{59 - i % 60:02d}:00+00:00",
             "leads": {"status": "bounced" if i < bounced else "sent"}} for i in range(n)]


def _pause(monkeypatch, touches):
    import gtm.send as send
    monkeypatch.setattr(send, "_touches", lambda db, mid, status, since=None: touches)
    db = _PauseDb()
    s = Settings.from_env({"PAUSE_BOUNCE_RATE": "0.03", "PAUSE_MIN_SENDS": "30", "PAUSE_MIN_BOUNCES": "3"})
    return send._auto_pause(db, {"id": "mb"}, NOW, s), db.updated


def test_auto_pause_at_3_of_the_last_30_first_emails(monkeypatch):
    paused, row = _pause(monkeypatch, _sent(30, bounced=3))
    assert paused and row["paused"] is True and row["paused_reason"] == "3 of the last 30 first emails bounced"


def test_auto_pause_ignores_follow_ups(monkeypatch):
    # 3 bounced of 30 first emails pauses even with 200 clean follow-ups beside them
    assert _pause(monkeypatch, _sent(30, bounced=3) + _sent(200, touch_no=2, start=1000))[0]
    # follow-ups do not count toward the 30: 20 first emails + 100 follow-ups is too few to judge
    assert not _pause(monkeypatch, _sent(20, bounced=3) + _sent(100, touch_no=3, start=1000))[0]


def test_auto_pause_counts_only_the_latest_30_first_emails(monkeypatch):
    clean_new = _sent(30)
    old_bounced = [dict(t, lead_id=f"O{i}", sent_at=f"2026-11-08T12:{i:02d}:00+00:00", leads={"status": "bounced"}) for i, t in enumerate(_sent(5))]
    assert not _pause(monkeypatch, old_bounced + clean_new)[0]  # input order must not matter: the newest 30 are clean


@pytest.mark.parametrize("utc,tz,ok", [
    (datetime(2026, 11, 10, 14, 0, tzinfo=timezone.utc), "America/Chicago", True),      # Tue 08:00 local
    (datetime(2026, 11, 14, 14, 0, tzinfo=timezone.utc), "America/Chicago", False),     # Saturday
    (datetime(2026, 11, 10, 12, 59, tzinfo=timezone.utc), "America/Chicago", False),    # Tue 06:59 local, too early
    (datetime(2026, 11, 10, 13, 0, tzinfo=timezone.utc), "America/Chicago", True),      # Tue 07:00 local
    (datetime(2026, 11, 10, 16, 59, tzinfo=timezone.utc), "America/Chicago", True),     # Tue 10:59 local
    (datetime(2026, 11, 10, 17, 0, tzinfo=timezone.utc), "America/Chicago", False),     # Tue 11:00 local, too late
    (datetime(2026, 11, 10, 17, 0, tzinfo=timezone.utc), "America/Los_Angeles", True),  # same instant is 09:00 in LA
    (datetime(2026, 11, 10, 13, 0, tzinfo=timezone.utc), None, True),                   # null tz falls back to Chicago (07:00)
    (datetime(2026, 11, 10, 12, 59, tzinfo=timezone.utc), None, False),                 # Chicago 06:59
    (datetime(2026, 3, 9, 11, 0, tzinfo=timezone.utc), "America/New_York", True),       # Monday after the DST start (a Sunday): 07:00 EDT
])
def test_in_window(utc, tz, ok):
    assert in_window(utc, tz) is ok


def test_dst_change_day_opens_at_seven_local():
    # clocks change Sunday 2026-03-08 (weekend, closed); Monday 03-09 07:00 EDT = 11:00 UTC opens
    assert in_window(datetime(2026, 3, 9, 11, 0, tzinfo=timezone.utc), "America/New_York")
    assert not in_window(datetime(2026, 3, 9, 10, 59, tzinfo=timezone.utc), "America/New_York")
    assert not in_window(datetime(2026, 3, 8, 12, 0, tzinfo=timezone.utc), "America/New_York")  # Sunday 08:00 EDT


@pytest.mark.parametrize("tz", [None, "America/Chicago", "America/Los_Angeles", "America/New_York"])
@pytest.mark.parametrize("day", [date(2026, 11, 10), date(2026, 11, 2), date(2026, 3, 9), date(2026, 3, 10)])
def test_every_slot_is_inside_the_leads_morning_window(day, tz):
    from zoneinfo import ZoneInfo

    z = ZoneInfo(tz or "America/Chicago")
    after = datetime(day.year, day.month, day.day, 7, 30, tzinfo=z)
    for seed in range(50):
        slot = pick_slot(after, tz, random.Random(seed))
        assert after < slot < window_end(after, tz) and in_window(slot, tz)
        assert 2 <= (slot - after).total_seconds() / 60 <= 5


def test_eleven_oclock_edge_is_excluded():
    from zoneinfo import ZoneInfo

    z = ZoneInfo("America/Chicago")
    assert pick_slot(datetime(2026, 11, 10, 10, 59, tzinfo=z), "America/Chicago", random.Random(1)) is None
    assert pick_slot(datetime(2026, 11, 10, 10, 50, tzinfo=z), "America/Chicago", random.Random(1)) < datetime(2026, 11, 10, 11, tzinfo=z)
    assert pick_slot(datetime(2026, 11, 10, 6, 59, tzinfo=z), "America/Chicago", random.Random(1)) is None  # before 07:00
    assert pick_slot(datetime(2026, 11, 14, 8, 0, tzinfo=z), "America/Chicago", random.Random(1)) is None  # Saturday


def test_null_tz_window_ends_at_eleven_chicago():
    assert window_end(NOW, None) == datetime(2026, 11, 10, 17, 0, tzinfo=timezone.utc)


def _status(db, lead_id, n=1):
    return touch(db, lead_id, n)["status"]


@pytest.mark.db
def test_follow_ups_are_scheduled_before_new_leads(world):
    db, bid, mb = world
    new = make_leads(db, bid, mb, 2, touch_status="approved", tkw={"approved_at": "2026-11-10T10:00:00+00:00"})
    (fu,) = make_leads(db, bid, mb, 1, status="sent", touch_no=2, touch_status="approved", offset=50)
    assert schedule_approved(db, mb, NOW, SETTINGS, random.Random(1)) == 2  # allowance 2
    assert _status(db, fu["id"], 2) == "scheduled" and touch(db, fu["id"], 2)["send_at"]
    assert sorted(_status(db, l["id"]) for l in new) == ["approved", "scheduled"]


@pytest.mark.db
def test_stranded_sending_counts_against_room(world):
    db, bid, mb = world
    make_leads(db, bid, mb, 1, touch_status="sending", offset=60)
    fresh = make_leads(db, bid, mb, 2, touch_status="approved")
    assert schedule_approved(db, mb, NOW, SETTINGS, random.Random(1)) == 1
    assert sorted(_status(db, l["id"]) for l in fresh) == ["approved", "scheduled"]


@pytest.mark.db
def test_outside_window_stays_approved_unless_anytime(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="approved", tz="America/Chicago")
    saturday = datetime(2026, 11, 14, 18, 0, tzinfo=timezone.utc)
    assert schedule_approved(db, mb, saturday, SETTINGS, random.Random(1)) == 0 and _status(db, l["id"]) == "approved"
    assert schedule_approved(db, mb, saturday, SETTINGS, random.Random(1), anytime=True) == 1


@pytest.mark.db
def test_stopped_and_blocked_leads_are_not_scheduled(world):
    db, bid, mb = world
    (a,) = make_leads(db, bid, mb, 1, status="replied", touch_status="approved", offset=70)
    (b,) = make_leads(db, bid, mb, 1, touch_status="approved", offset=71)
    db.table("suppression").insert({"domain": "glow71.com", "reason": "pytest"}).execute()
    assert schedule_approved(db, mb, NOW, SETTINGS, random.Random(1)) == 0
    assert _status(db, a["id"]) == "approved" and _status(db, b["id"]) == "approved"


def _ny(h, m=0, d=10):
    from zoneinfo import ZoneInfo

    return datetime(2026, 11, d, h, m, tzinfo=ZoneInfo("America/New_York"))


def _gaps_ok(ats):
    mins = [(b - a).total_seconds() / 60 for a, b in zip(ats, ats[1:])]
    return all(2 <= m <= 5 for m in mins)


@pytest.mark.db
def test_schedule_spaces_slots_with_a_gap_per_mailbox(world):
    db, bid, mb = world
    ls = make_leads(db, bid, mb, 5, touch_status="approved", tz="America/New_York")
    big = Settings.from_env({"RAMP_START": "10", "RAMP_STEP": "1", "DAILY_CAP": "40"})
    assert schedule_approved(db, mb, _ny(7), big, random.Random(3)) == 5
    ats = sorted(datetime.fromisoformat(touch(db, l["id"])["send_at"]) for l in ls)
    assert all(b > a for a, b in zip(ats, ats[1:])) and _gaps_ok(ats) and 2 <= (ats[0] - _ny(7)).total_seconds() / 60 <= 5 and ats[-1] < _ny(11)


@pytest.mark.db
def test_new_slots_start_after_already_scheduled_ones(world):
    db, bid, mb = world
    make_leads(db, bid, mb, 1, touch_status="scheduled", tkw={"send_at": _ny(8).isoformat()}, offset=10, tz="America/New_York")
    (new,) = make_leads(db, bid, mb, 1, touch_status="approved", tz="America/New_York")
    big = Settings.from_env({"RAMP_START": "10", "RAMP_STEP": "1", "DAILY_CAP": "40"})
    assert schedule_approved(db, mb, _ny(7, 30), big, random.Random(3)) == 1
    at = datetime.fromisoformat(touch(db, new["id"])["send_at"])
    assert _ny(8, 2) <= at <= _ny(8, 5)


@pytest.mark.db
def test_slot_past_eleven_leaves_the_touch_approved(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="approved", tz="America/New_York")
    big = Settings.from_env({"RAMP_START": "10", "RAMP_STEP": "1", "DAILY_CAP": "40"})
    assert schedule_approved(db, mb, _ny(10, 59), big, random.Random(3)) == 0  # a gap of at least 2 minutes always crosses 11:00
    t = touch(db, l["id"])
    assert t["status"] == "approved" and t["send_at"] is None


@pytest.mark.db
def test_earliest_closing_window_gets_slots_first(world):
    db, bid, mb = world
    pac = make_leads(db, bid, mb, 3, touch_status="approved", tz="America/Los_Angeles", tkw={"approved_at": "2026-11-09T10:00:00+00:00"})
    east = make_leads(db, bid, mb, 3, touch_status="approved", tz="America/New_York", offset=10, tkw={"approved_at": "2026-11-09T11:00:00+00:00"})
    big = Settings.from_env({"RAMP_START": "10", "RAMP_STEP": "1", "DAILY_CAP": "40"})
    assert schedule_approved(db, mb, _ny(10), big, random.Random(3)) == 6  # 10:00 ET = 07:00 PT
    e = [datetime.fromisoformat(touch(db, l["id"])["send_at"]) for l in east]
    p = [datetime.fromisoformat(touch(db, l["id"])["send_at"]) for l in pac]
    assert all(x < _ny(11) for x in e) and max(e) < min(p)


@pytest.mark.db
def test_weekend_schedules_nothing(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="approved", tz="America/New_York")
    assert schedule_approved(db, mb, _ny(8, d=14), SETTINGS, random.Random(3)) == 0 and touch(db, l["id"])["status"] == "approved"


@pytest.mark.db
def test_invalid_tz_uses_chicago_morning_window(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="approved", tz="Not/AZone")
    assert schedule_approved(db, mb, NOW, SETTINGS, random.Random(3)) == 1  # NOW is 08:00 Chicago
    assert NOW < datetime.fromisoformat(touch(db, l["id"])["send_at"]) < window_end(NOW, None)
    (m,) = make_leads(db, bid, mb, 1, touch_status="approved", tz="Not/AZone", offset=5)
    assert schedule_approved(db, mb, NOW - timedelta(hours=2), SETTINGS, random.Random(3)) == 0 and touch(db, m["id"])["status"] == "approved"  # 06:00 Chicago


PAST = "2026-11-10T13:55:00+00:00"  # five minutes before NOW: due, not stale
STALE = "2026-11-10T11:00:00+00:00"  # three hours before NOW


def _go(db, gm, mb, **kw):
    return send_scheduled(db, lambda addr: gm, mb, NOW, SETTINGS, **kw)


@pytest.mark.db
def test_touch_1_is_created_sent_and_marks_the_lead_sent(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="scheduled", tkw={"send_at": PAST})
    gm = Gmail()
    assert _go(db, gm, mb)["sent"] == 1 and gm.sent == ["draft1"]
    t = touch(db, l["id"])
    assert t["status"] == "sent" and t["sent_at"] and t["gmail_thread_id"] == "thread-draft1" and lead(db, l["id"])["status"] == "sent"
    assert "threadId" not in gm.created[0]


@pytest.mark.db
def test_send_once_under_two_concurrent_claims(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="scheduled", tkw={"send_at": PAST})
    gm = Gmail()
    with ThreadPoolExecutor(2) as ex:
        list(ex.map(lambda _: send_scheduled(get_db(), lambda addr: gm, mb, NOW, SETTINGS), range(2)))
    assert gm.sent == ["draft1"] and len(gm.created) == 1 and touch(db, l["id"])["status"] == "sent"


@pytest.mark.db
@pytest.mark.parametrize("stopper", ["replied", "bounced", "unsubscribed", "suppressed", "booked"])
def test_a_stopped_lead_is_cancelled_not_sent(world, stopper):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, status=stopper, touch_status="scheduled", tkw={"send_at": PAST})
    gm = Gmail()
    assert _go(db, gm, mb)["cancelled"] == 1 and gm.sent == [] and gm.created == [] and touch(db, l["id"])["status"] == "cancelled"


@pytest.mark.db
def test_suppressed_after_approval_is_cancelled_and_the_lead_suppressed(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="scheduled", tkw={"send_at": PAST})
    db.table("suppression").insert({"domain": "glow0.com", "reason": "pytest"}).execute()
    gm = Gmail()
    assert _go(db, gm, mb)["cancelled"] == 1 and gm.sent == []
    assert touch(db, l["id"])["status"] == "cancelled" and lead(db, l["id"])["status"] == "suppressed"


@pytest.mark.db
def test_touch_1_to_a_company_we_already_emailed_is_cancelled(world):
    db, bid, mb = world
    make_leads(db, bid, mb, 1, status="sent", touch_status="sent", offset=0)
    (b,) = make_leads(db, bid, mb, 1, touch_status="scheduled", offset=1, tkw={"send_at": PAST})
    db.table("leads").update({"domain": "glow0.com", "owner_email": "other@glow0.com"}).eq("id", b["id"]).execute()
    gm = Gmail()
    assert _go(db, gm, mb)["cancelled"] == 1 and gm.sent == [] and touch(db, b["id"])["status"] == "cancelled"


@pytest.mark.db
def test_not_yet_due_or_outside_the_window_is_left_scheduled(world):
    db, bid, mb = world
    (later,) = make_leads(db, bid, mb, 1, touch_status="scheduled", tkw={"send_at": "2026-11-10T15:00:00+00:00"}, offset=0)
    (night,) = make_leads(db, bid, mb, 1, touch_status="scheduled", tkw={"send_at": PAST}, offset=1, tz="America/Chicago")
    gm = Gmail()
    saturday = datetime(2026, 11, 14, 18, 0, tzinfo=timezone.utc)
    assert send_scheduled(db, lambda a: gm, mb, NOW - timedelta(hours=1), SETTINGS).get("sent", 0) == 0  # 07:00 Chicago: neither is due yet
    assert send_scheduled(db, lambda a: gm, mb, saturday, SETTINGS)["deferred"] == 2 and gm.sent == []
    assert touch(db, later["id"])["status"] == "scheduled" and touch(db, night["id"])["status"] == "scheduled"
    assert send_scheduled(db, lambda a: gm, mb, saturday, SETTINGS, anytime=True)["sent"] == 2


@pytest.mark.db
def test_create_draft_failure_reverts_to_scheduled(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="scheduled", tkw={"send_at": PAST})

    class Down(Gmail):
        def create(self, **kw):
            raise RuntimeError("quota")

    gm = Down()
    out = _go(db, gm, mb)
    assert out["errors"] == 1 and gm.sent == [] and touch(db, l["id"])["status"] == "scheduled"


@pytest.mark.db
def test_send_draft_failure_leaves_sending_and_is_not_retried(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="scheduled", tkw={"send_at": PAST})

    class Lost(Gmail):
        def send(self, **kw):
            raise TimeoutError("ambiguous")

    out = _go(db, Lost(), mb)
    t = touch(db, l["id"])
    assert out["stranded"] == 1 and t["status"] == "sending" and t["gmail_draft_id"] == "draft1"
    assert t["gmail_thread_id"] == "dthread-draft1"  # saved before the send, so Mark sent still has a thread to read replies from
    gm = Gmail()
    assert _go(db, gm, mb).get("sent", 0) == 0 and gm.created == []


@pytest.mark.db
def test_sent_thread_gets_the_cold_email_label(world):
    db, bid, mb = world
    make_leads(db, bid, mb, 1, touch_status="scheduled", tkw={"send_at": PAST})
    gm = Gmail()
    assert _go(db, gm, mb)["sent"] == 1
    assert gm.modified == [("thread-draft1", ["Label_9"])]


@pytest.mark.db
def test_follow_up_touch_labels_its_thread_too(world):
    db, bid, mb = world
    make_leads(db, bid, mb, 1, status="sent", touch_no=2, touch_status="scheduled", tkw={"send_at": PAST, "gmail_thread_id": "thread-1"})
    gm = Gmail()
    assert _go(db, gm, mb)["sent"] == 1
    assert gm.modified == [("thread-draft1", ["Label_9"])]


@pytest.mark.db
def test_missing_label_still_marks_sent_and_warns(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="scheduled", tkw={"send_at": PAST})
    gm = Gmail()
    gm.label_list = []
    out = _go(db, gm, mb)
    assert out["sent"] == 1 and out["label_failed"] == 1 and gm.modified == [] and touch(db, l["id"])["status"] == "sent"


@pytest.mark.db
def test_label_api_error_does_not_undo_sent(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="scheduled", tkw={"send_at": PAST})

    class Broken(Gmail):
        def modify(self, **kw):
            raise TimeoutError("no")

    out = _go(db, Broken(), mb)
    assert out["sent"] == 1 and out["label_failed"] == 1 and touch(db, l["id"])["status"] == "sent"


@pytest.mark.db
def test_touch_2_replies_in_the_touch_1_thread(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, status="sent", touch_no=2, touch_status="scheduled", tkw={"send_at": PAST, "gmail_thread_id": "thread-1"})
    gm = Gmail()
    assert _go(db, gm, mb)["sent"] == 1
    msg = gm.created[0]
    assert msg["threadId"] == "thread-1" and b"In-Reply-To: <first@x>" in base64.urlsafe_b64decode(msg["raw"])
    assert touch(db, l["id"], 2)["status"] == "sent" and lead(db, l["id"])["status"] == "sent"


def _tick(db, gm, on=True, sets=None, **kw):
    import gtm.send as send

    sets = {"sending_on": on, **(sets or {})}
    send.setting = lambda key, db=None: sets.get(key, False)  # the sending_on flag and any other setting; the real settings row is never touched
    return send_tick(db, lambda addr: gm, lambda s, p: {"kind": "other"}, settings=SETTINGS, **{"now": NOW, "thread_messages": lambda svc, tid: [], "recent_bounces": lambda svc: [], **kw})


@pytest.fixture(autouse=True)
def _restore_setting():
    import gtm.send as send

    real = send.setting
    yield
    send.setting = real


@pytest.fixture(autouse=True)
def _no_real_recheck(monkeypatch):
    """A touch scheduled days before a test's `now` counts as parked: the re-check must never reach the real ZeroBounce or NeverBounce (tests/test_send_guards.py covers it)."""
    monkeypatch.setattr("gtm.send.recheck_email", lambda db, lead_id, email: None)


@pytest.mark.db
@pytest.mark.parametrize("messages", [[], [{"payload": {"headers": [{"name": "Subject", "value": "s"}], "mimeType": "text/plain", "body": {}}}]])
def test_touch_2_without_a_message_id_still_sends_with_only_the_thread_id(world, messages):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, status="sent", touch_no=2, touch_status="scheduled", tkw={"send_at": PAST, "gmail_thread_id": "thread-1"})

    class NoId(Gmail):
        def get(self, **kw):
            if self.kind == "threads":
                return type("E", (), {"execute": lambda s, **k: {"messages": messages}})()
            return super().get(**kw)

    gm = NoId()
    assert _go(db, gm, mb)["sent"] == 1
    assert gm.created[0]["threadId"] == "thread-1" and b"In-Reply-To" not in base64.urlsafe_b64decode(gm.created[0]["raw"])
    assert touch(db, l["id"], 2)["status"] == "sent"


@pytest.mark.db
def test_an_invalid_tz_falls_back_to_chicago_and_does_not_abort_the_tick(world):
    db, bid, mb = world
    (bad,) = make_leads(db, bid, mb, 1, touch_status="approved", tz="Not/AZone")
    (good,) = make_leads(db, bid, mb, 1, touch_status="approved", offset=1)
    out = _tick(db, Gmail(), mailbox_id=mb["id"])
    assert out["scheduled"] == 2 and out["bad_tz"] >= 1 and touch(db, bad["id"])["status"] == "scheduled" and touch(db, good["id"])["status"] == "scheduled"


@pytest.mark.db
def test_tick_stamps_todays_allowance_on_the_mailbox(world):
    db, bid, mb = world
    _tick(db, Gmail(), mailbox_id=mb["id"], anytime=True)
    row = db.table("mailboxes").select("allowance_today,allowance_date").eq("id", mb["id"]).execute().data[0]
    assert row == {"allowance_today": 2, "allowance_date": TODAY.isoformat()}  # SETTINGS ramp_start 2, no earlier sending days


@pytest.mark.db
def test_a_paused_mailbox_is_not_stamped(world):
    db, bid, mb = world
    db.table("mailboxes").update({"paused": True, "paused_reason": "pytest"}).eq("id", mb["id"]).execute()
    _tick(db, Gmail(), mailbox_id=mb["id"])
    row = db.table("mailboxes").select("allowance_today,allowance_date").eq("id", mb["id"]).execute().data[0]
    assert row == {"allowance_today": None, "allowance_date": None}


@pytest.mark.db
def test_tick_does_nothing_when_sending_off(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="scheduled", tkw={"send_at": PAST})
    gm = Gmail()
    assert _tick(db, gm, mailbox_id=mb["id"], on=False) == {"off": 1} and gm.sent == [] and touch(db, l["id"])["status"] == "scheduled"


@pytest.mark.db
def test_force_sends_even_when_off(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="scheduled", tkw={"send_at": PAST})
    gm = Gmail()
    out = _tick(db, gm, mailbox_id=mb["id"], on=False, force=True)
    assert out["send"]["sent"] == 1 and touch(db, l["id"])["status"] == "sent"
    assert db.table("mailboxes").select("replies_checked_at").eq("id", mb["id"]).execute().data[0]["replies_checked_at"]


@pytest.mark.db
def test_tick_schedules_and_sends_an_approved_touch(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="approved")
    gm = Gmail()
    out = _tick(db, gm, mailbox_id=mb["id"], anytime=True)
    assert out["scheduled"] == 1 and out["send"]["sent"] == 1 and touch(db, l["id"])["status"] == "sent"


@pytest.mark.db
def test_force_schedules_an_approved_touch_in_a_slot_and_sends_only_what_is_due(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="approved")
    out = _tick(db, Gmail(), mailbox_id=mb["id"], force=True)  # NOW is inside the window; no anytime
    t = touch(db, l["id"])
    assert out["scheduled"] == 1 and out["send"].get("sent", 0) == 0 and t["status"] == "scheduled" and datetime.fromisoformat(t["send_at"]) > NOW


@pytest.mark.db
def test_immediate_force_spaces_slots_instead_of_bursting(world):
    db, bid, mb = world
    ls = make_leads(db, bid, mb, 5, touch_status="approved")
    big = Settings.from_env({"RAMP_START": "10", "RAMP_STEP": "1", "DAILY_CAP": "40"})
    import gtm.send as send

    send.setting = lambda key, db=None: False
    out = send.send_tick(db, lambda a: Gmail(), lambda s, p: {"kind": "other"}, settings=big, now=NOW, mailbox_id=mb["id"], force=True, thread_messages=lambda svc, tid: [], recent_bounces=lambda svc: [])
    ats = [datetime.fromisoformat(touch(db, l["id"])["send_at"]) for l in ls]
    ats.sort()
    assert out["scheduled"] == 5 and all(b > a for a, b in zip(ats, ats[1:])) and _gaps_ok(ats) and ats[0] > NOW


@pytest.mark.db
def test_tick_does_nothing_when_mailbox_paused(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="scheduled", tkw={"send_at": PAST})
    db.table("mailboxes").update({"paused": True, "paused_reason": "pytest"}).eq("id", mb["id"]).execute()
    gm = Gmail()
    out = _tick(db, gm, mailbox_id=mb["id"])
    assert out["scheduled"] == 0 and out["send"] == {} and gm.sent == [] and touch(db, l["id"])["status"] == "scheduled"


@pytest.mark.db
def test_bounce_spike_auto_pauses_and_sends_nothing(world):
    db, bid, mb = world
    old = datetime.combine(TODAY - timedelta(days=2), time(12), tzinfo=timezone.utc).isoformat()
    history = make_leads(db, bid, mb, 25, status="sent", touch_status="sent", offset=100, prefix="PYB_", sent_at=old)
    for l in history[:5]:  # 5 of 25 bounced = 20%
        db.table("leads").update({"status": "bounced"}).eq("id", l["id"]).execute()
    (due,) = make_leads(db, bid, mb, 1, touch_status="scheduled", offset=0, tkw={"send_at": PAST})
    gm = Gmail()
    out = _tick(db, gm, mailbox_id=mb["id"])
    row = db.table("mailboxes").select("*").eq("id", mb["id"]).execute().data[0]
    assert out["paused"] == 1 and gm.sent == [] and row["paused"] is True and "bounce" in row["paused_reason"]
    assert touch(db, due["id"])["status"] == "scheduled"


@pytest.mark.db
def test_clearing_a_bounce_pause_with_ramp_from_does_not_repause_on_the_same_bounces(world):
    db, bid, mb = world
    old = datetime.combine(TODAY - timedelta(days=2), time(12), tzinfo=timezone.utc).isoformat()
    history = make_leads(db, bid, mb, 25, status="sent", touch_status="sent", offset=100, prefix="PYB_", sent_at=old)
    for l in history[:5]:
        db.table("leads").update({"status": "bounced"}).eq("id", l["id"]).execute()
    assert _tick(db, Gmail(), mailbox_id=mb["id"])["paused"] == 1
    db.table("mailboxes").update({"paused": False, "paused_reason": None, "ramp_from": TODAY.isoformat()}).eq("id", mb["id"]).execute()
    out = _tick(db, Gmail(), mailbox_id=mb["id"])
    assert "paused" not in out and db.table("mailboxes").select("paused").eq("id", mb["id"]).execute().data[0]["paused"] is False


@pytest.mark.db
def test_stale_scheduled_touches_are_respread_not_sent_back_to_back(world):
    db, bid, mb = world
    ls = make_leads(db, bid, mb, 2, touch_status="scheduled", tkw={"send_at": STALE})  # ramp_start 2: room for both
    gm = Gmail()
    out = _tick(db, gm, mailbox_id=mb["id"])
    ts = [touch(db, l["id"]) for l in ls]
    assert gm.sent == [] and out["send"].get("sent", 0) == 0
    assert all(t["status"] == "scheduled" and datetime.fromisoformat(t["send_at"]) >= NOW for t in ts)  # a fresh send_at in the rest of today's window
    ats = sorted(datetime.fromisoformat(t["send_at"]) for t in ts)
    assert _gaps_ok(ats) and ats[-1] < window_end(NOW, None)  # re-slotted one after the other, 2-5 minutes apart
    others = [datetime.fromisoformat(t["send_at"]) for t in db.table("touches").select("send_at,id").eq("status", "scheduled").execute().data if t["id"] not in {x["id"] for x in ts} and t["send_at"]]
    assert all(abs((a - o).total_seconds()) >= 120 for a in ats for o in others)  # no collision with other scheduled slots


@pytest.mark.db
def test_tick_reads_replies_before_sending(world):
    """Anti-goal: emailing after an opt-out. The lead is still `sent` in the database until replies are read."""
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, status="sent", touch_no=2, touch_status="scheduled", tkw={"send_at": PAST, "gmail_thread_id": "thread-1"})
    db.table("touches").insert({"lead_id": l["id"], "touch_no": 1, "status": "sent", "gmail_thread_id": "thread-1", "sent_at": "2026-11-07T12:00:00+00:00"}).execute()
    gm = Gmail()
    inbox = {"thread-1": [{"from": "Dana <dana@glow0.com>", "subject": "Re: s", "headers": {}, "body": "Please stop emailing me."}]}
    out = _tick(db, gm, mailbox_id=mb["id"], thread_messages=lambda svc, tid: inbox.get(tid, []))  # other mailboxes' leads may have threads too
    assert gm.sent == [] and out["replies"] == {"opt_out": 1}
    assert touch(db, l["id"], 2)["status"] == "cancelled" and lead(db, l["id"])["status"] == "unsubscribed"


def _checked(db, mb, ago_min):
    db.table("mailboxes").update({"replies_checked_at": (NOW - timedelta(minutes=ago_min)).isoformat()}).eq("id", mb["id"]).execute()


@pytest.mark.db
@pytest.mark.parametrize("ago,reads", [(1, False), (11, True), (None, True)])
def test_replies_are_read_at_most_every_ten_minutes_but_sending_happens_every_tick(world, ago, reads):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="scheduled", tkw={"send_at": PAST})
    (h,) = make_leads(db, bid, mb, 1, status="sent", touch_status="sent", offset=50, prefix="REHEARSAL_F_", sent_at="2026-11-07T12:00:00+00:00", tkw={"gmail_thread_id": "t-h"})
    if ago is not None:
        _checked(db, mb, ago)
    seen = []
    out = _tick(db, Gmail(), mailbox_id=mb["id"], thread_messages=lambda svc, tid: seen.append(tid) or [])
    assert ("t-h" in seen) is reads and out["send"]["sent"] == 1


@pytest.mark.db
def test_force_reads_replies_even_when_recently_checked(world):
    db, bid, mb = world
    make_leads(db, bid, mb, 1, status="sent", touch_status="sent", prefix="REHEARSAL_F_", sent_at="2026-11-07T12:00:00+00:00", tkw={"gmail_thread_id": "t-f"})
    _checked(db, mb, 1)
    seen = []
    _tick(db, Gmail(), mailbox_id=mb["id"], force=True, thread_messages=lambda svc, tid: seen.append(tid) or [])
    assert "t-f" in seen


def _auth_error(kind):
    from types import SimpleNamespace

    from google.auth.exceptions import RefreshError
    from googleapiclient.errors import HttpError

    return {"token": RuntimeError("Gmail token missing or invalid for x: re-authorise on the Mac"), "refresh": RefreshError("x" * 300),
            "http403": HttpError(SimpleNamespace(status=403, reason="x" * 300), b"")}[kind]


def _broken_tick(db, mb, exc, where):
    gm = Gmail()

    def gmail_for(addr):
        if where == "service":
            raise exc
        return gm

    def tm(svc, tid):
        raise exc

    import gtm.send as send

    send.setting = lambda key, db=None: True
    out = send_tick(db, gmail_for, lambda s, p: {"kind": "other"}, settings=SETTINGS, now=NOW, mailbox_id=mb["id"], thread_messages=tm, recent_bounces=lambda svc: [])
    return out, gm, db.table("mailboxes").select("*").eq("id", mb["id"]).execute().data[0]


@pytest.mark.db
@pytest.mark.parametrize("kind,where", [("token", "service"), ("refresh", "replies"), ("http403", "replies")])
def test_a_gmail_auth_failure_pauses_that_mailbox_with_the_reason(world, kind, where):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="scheduled", tkw={"send_at": PAST})
    make_leads(db, bid, mb, 1, status="sent", touch_status="sent", offset=60, prefix="REHEARSAL_F_", sent_at="2026-11-07T12:00:00+00:00", tkw={"gmail_thread_id": "t-g"})
    exc = _auth_error(kind)
    out, gm, row = _broken_tick(db, mb, exc, where)
    assert out["paused"] == 1 and gm.sent == [] and row["paused"] is True
    name = type(exc).__name__
    assert row["paused_reason"].startswith(f"gmail: {name}: ") and len(row["paused_reason"]) <= len(f"gmail: {name}: ") + 120
    assert touch(db, l["id"])["status"] == "scheduled"


@pytest.mark.db
@pytest.mark.parametrize("exc", [ConnectionError("llm down"), TimeoutError("5xx")])
def test_a_non_auth_failure_skips_that_mailbox_this_tick_without_pausing(world, exc, capsys):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="scheduled", tkw={"send_at": PAST})
    make_leads(db, bid, mb, 1, status="sent", touch_status="sent", offset=60, prefix="REHEARSAL_F_", sent_at="2026-11-07T12:00:00+00:00", tkw={"gmail_thread_id": "t-g"})
    out, gm, row = _broken_tick(db, mb, exc, "replies")
    assert "paused" not in out and row["paused"] is False and row["replies_checked_at"] is None  # not stamped: the next tick reads again
    assert gm.sent == [] and touch(db, l["id"])["status"] == "scheduled"  # no sending on unread replies
    assert type(exc).__name__ in capsys.readouterr().out


@pytest.mark.db
def test_tick_touches_only_the_given_mailbox(world):
    db, bid, mb = world
    other = db.table("mailboxes").insert({"address": "pytest-send-other@example.com", "daily_cap": 40, "enabled_on": TODAY.isoformat()}).execute().data[0]
    (l,) = make_leads(db, bid, other, 1, touch_status="scheduled", tkw={"send_at": PAST})
    gm = Gmail()
    _tick(db, gm, mailbox_id=mb["id"])
    row = db.table("mailboxes").select("*").eq("id", other["id"]).execute().data[0]
    assert gm.sent == [] and touch(db, l["id"])["status"] == "scheduled" and row["replies_checked_at"] is None and row["paused"] is False


def test_sending_lives_only_in_send_py_so_drafting_can_never_send():
    assert "send_draft" not in Path("gtm/draft.py").read_text()


class Gmail:
    def __init__(self):
        self.sent = []
        self.modified = []
        self.label_list = [{"id": "Label_9", "name": "Cold Email"}]

    def users(self):
        return self

    def labels(self):
        return self

    def list(self, **kw):
        return type("E", (), {"execute": lambda s, lst=self.label_list: {"labels": lst}})()

    def modify(self, **kw):
        self.modified.append((kw["id"], kw["body"]["addLabelIds"]))
        return type("E", (), {"execute": lambda s: {}})()

    def drafts(self):
        self.kind = "drafts"
        return self

    def send(self, **kw):
        self.sent.append(kw["body"]["id"])
        return type("E", (), {"execute": lambda s: {"id": "m", "threadId": f"thread-{kw['body']['id']}"}})()

    created: list = []

    def create(self, **kw):
        self.created = [*self.created, kw["body"]["message"]]
        return type("E", (), {"execute": lambda s: {"id": f"draft{len(self.created)}"}})()

    def threads(self):
        self.kind = "threads"
        return self

    def get(self, **kw):
        if self.kind == "drafts":
            return type("E", (), {"execute": lambda s: {"id": kw["id"], "message": {"threadId": f"dthread-{kw['id']}"}}})()
        return type("E", (), {"execute": lambda s, **k: {"messages": [{"payload": {"headers": [{"name": "Message-ID", "value": "<first@x>"}]}}]}})()


@pytest.fixture
def world():
    db = get_db()
    bid = new_batch(db, "A", "TX", ["x"])
    mb = db.table("mailboxes").insert({"address": "pytest-send@example.com", "daily_cap": 40, "enabled_on": TODAY.isoformat()}).execute().data[0]
    yield db, bid, mb
    db.table("suppression").delete().like("reason", "pytest%").execute()
    purge_test_suppression(db)  # written by apply_reply in the reply-check test; only the tests' own addresses
    db.table("leads").delete().like("place_id", "TEST_%").execute()
    db.table("leads").delete().like("place_id", "PYB_%").execute()
    db.table("leads").delete().like("place_id", "REHEARSAL_B_%").execute()
    db.table("leads").delete().like("place_id", "REHEARSAL_F_%").execute()
    db.table("mailboxes").delete().like("address", "pytest-send%").execute()
    db.table("batches").delete().eq("id", bid).execute()


def make_leads(db, bid, mb, n, status="drafted", touch_no=1, touch_status="drafted", offset=0, prefix="TEST_", sent_at=None, tkw=None, **lead_kw):
    items = [{"placeId": f"{prefix}{offset + i:03d}", "title": f"Spa {i}", "website": f"https://glow{offset + i}.com", "categories": ["Medical spa"], "state": "Texas"} for i in range(n)]
    rows = [{**place_to_lead(it, bid), "status": status, "owner_name": "Dana W", "owner_email": f"dana@glow{offset + i}.com", "email_verified": True,
             "mailbox_id": mb["id"], **lead_kw} for i, it in enumerate(items)]
    leads = db.table("leads").insert(rows).execute().data
    db.table("touches").insert([{"lead_id": l["id"], "touch_no": touch_no, "status": touch_status, "gmail_draft_id": f"d{l['place_id']}", "subject": "s", "body": "b",
                                 "scheduled_for": TODAY.isoformat(), "sent_at": sent_at, **(tkw or {})} for l in leads]).execute()
    return leads


def touch(db, lead_id, n=1):
    return db.table("touches").select("*").eq("lead_id", lead_id).eq("touch_no", n).execute().data[0]


def lead(db, lead_id):
    return db.table("leads").select("*").eq("id", lead_id).execute().data[0]

SATURDAY = datetime(2026, 11, 14, 18, 0, tzinfo=timezone.utc)  # outside any weekday window


@pytest.mark.db
def test_send_anytime_setting_lets_the_tick_send_outside_the_window(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="approved")
    out = _tick(db, Gmail(), mailbox_id=mb["id"], now=SATURDAY, sets={"send_anytime": True})
    assert out["scheduled"] == 1 and out["send"]["sent"] == 1


@pytest.mark.db
def test_without_the_send_anytime_setting_a_saturday_tick_sends_nothing(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="approved")
    out = _tick(db, Gmail(), mailbox_id=mb["id"], now=SATURDAY)
    assert out["scheduled"] == 0 and out["send"].get("sent", 0) == 0 and touch(db, l["id"])["status"] == "approved"


def _http(status, reason_json=b"{}"):
    from types import SimpleNamespace

    from googleapiclient.errors import HttpError

    return HttpError(SimpleNamespace(status=status, reason="x"), reason_json)


@pytest.mark.parametrize("status,body,auth", [
    (403, b'{"error":{"errors":[{"reason":"userRateLimitExceeded"}]}}', False),  # Gmail's transient 403s must not pause the mailbox
    (403, b'{"error":{"errors":[{"reason":"rateLimitExceeded"}]}}', False),
    (403, b'{"error":{"errors":[{"reason":"backendError"}]}}', False),
    (403, b'{"error":{"errors":[{"reason":"insufficientPermissions"}]}}', True),
    (403, b"", True),
    (401, b"{}", True),
])
def test_only_real_token_failures_count_as_auth(status, body, auth):
    from gtm.send import _is_auth_failure

    assert _is_auth_failure(_http(status, body)) is auth


@pytest.mark.db
def test_holiday_pause_blocks_schedule_and_send(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="approved", tz="America/Chicago")
    class Gm:
        sent = []
    gm = Gm()
    out = _tick(db, gm, sets={"send_pause_from": "2026-11-01", "send_pause_to": "2026-12-31"})  # NOW is inside the range
    assert out.get("holiday") == 1 and out["scheduled"] == 0 and out["send"] == {} and gm.sent == []
    assert _status(db, l["id"]) == "approved"


@pytest.mark.db
def test_live_worker_skips_example_dot_com_fixture_mailboxes(world):
    db, bid, mb = world
    (l,) = make_leads(db, bid, mb, 1, touch_status="approved", tz="America/Chicago")

    class Gm:
        sent = []

    out = _tick(db, Gm(), skip_fixtures=True)
    assert out["scheduled"] == 0 and out["replies"] == {} and _status(db, l["id"]) == "approved"
    # not asserting `paused`: until this fix is deployed the live VM worker pauses the fixture mailbox itself, which is the bug this skip removes
