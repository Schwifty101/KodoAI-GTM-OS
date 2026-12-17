"""Send pass: the ONLY place a draft becomes an email. Ramp by sending days, send window, atomic claim, pause on a bounce spike, stop/suppression re-checked at send time."""

from __future__ import annotations

import random
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from gtm.config import Settings, get_settings
from gtm.db import fetch_all
from gtm.gmail import create_draft, draft_thread_id, label_id, label_thread, send_draft, thread_messages
from gtm.mailhost import mail_host, risk
from gtm.neverbounce import nb_check, nb_passes, nb_switch
from gtm.replies import run_replies
from gtm.select import _blocklists, blocked_reason
from gtm.settings_store import clear_cache, setting
from gtm.status import Status
from gtm.zerobounce import zb_check, zb_decision, zb_hard_negative

STOPPED = {Status.REPLIED.value, Status.BOUNCED.value, Status.UNSUBSCRIBED.value, Status.SUPPRESSED.value, Status.BOOKED.value}
REPLIES_EVERY_MINUTES = 10  # replies are read per mailbox at most this often: one threads.get per sent lead per read
STALE_MINUTES = 15  # a scheduled touch this far overdue (pause, outage, overnight) is re-spread instead of sent in a burst
WINDOW_DAYS = 7  # bounce rate is judged over the last week of sends
FIRST_EMAIL_WINDOW = 30  # the pause judges only the latest this-many sent first emails (Touch 1); follow-ups go to an address that already took mail
SEND_START, SEND_END = 7, 11  # local hours, Mon-Fri: the owner chose a morning window on 2026-12-01 (spec 2026-12-01-cold-email-label-and-morning-send-design, section "Why"); a lead with no tz uses Chicago
GAP_MINUTES = (2, 5)  # random gap between consecutive planned sends of one mailbox


_bad_tz = 0  # invalid tz strings met so far; send_tick reports the change per tick


def _zone(tz: str | None) -> ZoneInfo:
    global _bad_tz
    try:
        return ZoneInfo(tz or "America/Chicago")
    except (ZoneInfoNotFoundError, ValueError):  # one bad lead must not abort the mailbox's tick
        _bad_tz += 1
        return ZoneInfo("America/Chicago")


def in_window(now: datetime, tz: str | None) -> bool:
    local = now.astimezone(_zone(tz))
    return local.weekday() < 5 and SEND_START <= local.hour < SEND_END


def is_test_lead(place_id: str) -> bool:
    return place_id.startswith(("TEST_", "REHEARSAL_"))


def sending_days(db, mailbox_id: str, before: date) -> int:
    """Distinct UTC days before `before` (and on or after the mailbox's ramp_from) on which it sent to a real lead: the ramp counts these, not calendar days."""
    start = db.table("mailboxes").select("ramp_from").eq("id", mailbox_id).execute().data[0]["ramp_from"] or ""
    rows = fetch_all(lambda: db.table("touches").select("sent_at,leads!inner(place_id)").eq("status", "sent").eq("leads.mailbox_id", mailbox_id).lt("sent_at", before.isoformat()).order("id"))
    days = {_day(r["sent_at"]) for r in rows if not is_test_lead(r["leads"]["place_id"])}
    return sum(d >= start for d in days)


def allowance(mailbox: dict, days_sent: int, ramp_start: int, ramp_step: int, cap: int) -> int:
    if not mailbox.get("enabled_on") or mailbox.get("paused"):
        return 0
    return min(cap, ramp_start + ramp_step * days_sent)


def today_allowance(db, mailbox: dict, day: date, settings: Settings) -> int:
    # owner's stored ramp_start (> 0) wins over Settings. It only bites after ramp_from is reset: a holiday pause does not restart the ramp, only `mailbox unpause` does
    return allowance(mailbox, sending_days(db, mailbox["id"], day), setting("ramp_start", db) or settings.ramp_start, settings.ramp_step, min(settings.daily_cap, mailbox["daily_cap"]))


def window_end(now: datetime, tz: str | None) -> datetime:
    z = _zone(tz)
    d = now.astimezone(z)
    return datetime(d.year, d.month, d.day, SEND_END, tzinfo=z)


def pick_slot(after: datetime, tz: str | None, rng: random.Random) -> datetime | None:
    """`after` plus a random 2-5 minute gap, or None when `after` is not on a Mon-Fri local day past 07:00 or the slot would reach 11:00 local."""
    local = after.astimezone(_zone(tz))
    if local.weekday() >= 5 or local.hour < SEND_START:
        return None
    at = after + timedelta(minutes=rng.uniform(*GAP_MINUTES))
    return at if at < window_end(after, tz) else None


def _touches(db, mailbox_id: str, status: str, since: str | None = None) -> list[dict]:
    """The mailbox's touches in one status, each with its lead's fields under `leads`."""
    def q():
        r = db.table("touches").select("*,leads!inner(status,tz,owner_email,domain,batch_no)").eq("leads.mailbox_id", mailbox_id).eq("status", status)
        return (r.gte("sent_at", since) if since else r).order("id")
    return fetch_all(q)


PARKED_DAYS = 14  # a Touch 1 scheduled longer ago than this (two weeks, owner 2026-12-14) has its email checked again before sending


def _email_risk(t: dict) -> int:
    email = t["leads"].get("owner_email") or ""
    return risk(email.rsplit("@", 1)[-1] if "@" in email else t["leads"].get("domain"))


def recheck_email(db, lead_id, email: str) -> str | None:
    """A parked email's re-check: None passes, else the problem it is held with. ZeroBounce first (verdict saved on the lead); a hard
    negative holds as zb_<status> in both modes with no NeverBounce call. Otherwise zb_gate_mode decides: enforce needs zb_decision,
    shadow keeps the old nb_passes rule. Any error (or a spent cap) raises, so the touch waits instead of being held."""
    z = zb_check(email)
    db.table("leads").update({"zb_status": z["status"], "zb_sub_status": z["sub_status"], "zb_checked_at": z["checked_at"]}).eq("id", lead_id).execute()
    if zb_hard_negative(z["status"]):
        return "zb_" + z["status"]
    if not setting("nb_enabled", db):  # NeverBounce is off: ZeroBounce alone decides
        return None if z["status"] == "valid" else "email_stale"
    r = nb_check(email)
    nb_switch(db, r.get("credits_left"))  # the last credits just went: later re-checks use ZeroBounce alone
    nb = r["result"]
    ok = zb_decision(z["status"], nb) if setting("zb_gate_mode", db) == "enforce" else nb_passes(nb, email)
    return None if ok else "email_stale"


def _order(t: dict, now: datetime) -> tuple:
    """Send order: later touches first, then the zone whose window closes first (one cursor serves mixed zones, so batch order may only act inside a zone), then lowest batch number (unnumbered last), then lower-risk mail host, then approval time."""
    b = t["leads"].get("batch_no")
    return (-t["touch_no"], window_end(now, t["leads"].get("tz")), b if b is not None else float("inf"), _email_risk(t), t["approved_at"] or "")


def schedule_approved(db, mailbox: dict, now: datetime, settings: Settings, rng: random.Random | None = None, anytime: bool = False) -> int:
    """Approved -> scheduled in spaced slots (2-5 minutes apart, per mailbox) in the lead's morning window, while today's allowance has room. Follow-ups first."""
    rng, now = rng or random.Random(), now.astimezone(timezone.utc)
    mb = mailbox["id"]
    taken = len(_touches(db, mb, "scheduled")) + len(_touches(db, mb, "sending")) + len(_touches(db, mb, "sent", now.date().isoformat()))
    room = today_allowance(db, mailbox, now.date(), settings) - taken
    suppressed, contacted = _blocklists(db)
    last = max([now] + [datetime.fromisoformat(t["send_at"]) for t in _touches(db, mb, "scheduled") if t["send_at"]])
    n = 0
    ms_cap = setting("cap_microsoft_day", db) or 0  # first emails to Microsoft-hosted leads per day (0 = no limit)
    is_ms = lambda t: t["touch_no"] == 1 and mail_host((t["leads"].get("owner_email") or "").rsplit("@", 1)[-1]) == "microsoft"
    ms_today = sum(is_ms(t) for st in ("scheduled", "sending") for t in _touches(db, mb, st)) + sum(is_ms(t) for t in _touches(db, mb, "sent", now.date().isoformat())) if ms_cap > 0 else 0
    for t in sorted(_touches(db, mb, "approved"), key=lambda t: _order(t, now)):  # earliest-closing window first (one cursor serves mixed zones, so risk may only reorder inside a zone), then lower-risk mail hosts first
        if room <= 0:
            break
        lead = t["leads"]
        if lead["status"] != (Status.DRAFTED.value if t["touch_no"] == 1 else Status.SENT.value) or blocked_reason(lead, suppressed, contacted if t["touch_no"] == 1 else set()):
            continue
        if ms_cap > 0 and is_ms(t) and ms_today >= ms_cap:
            continue  # Microsoft first-email cap reached: stays approved
        tz = lead.get("tz")
        slotted = not anytime  # anytime is rehearsal only: sends now; everything else, terminal `send --confirm` included, is spaced
        if not slotted:
            at = now
        elif in_window(now, tz):
            at = pick_slot(last, tz, rng)
        else:
            at = None
        if at is None:
            continue  # outside its window now or no slot left before 11:00: stays approved, a later tick picks it up
        if db.table("touches").update({"status": "scheduled", "send_at": at.astimezone(timezone.utc).isoformat()}).eq("id", t["id"]).eq("status", "approved").execute().data:
            room -= 1
            n += 1
            ms_today += ms_cap > 0 and is_ms(t)
            if slotted:
                last = at
    return n


def respread_stale(db, mailbox: dict, now: datetime) -> int:
    """Scheduled touches overdue by more than STALE_MINUTES go back to approved (send_at cleared) so schedule_approved spreads them again."""
    cutoff = now - timedelta(minutes=STALE_MINUTES)
    ids = [t["id"] for t in _touches(db, mailbox["id"], "scheduled") if datetime.fromisoformat(t["send_at"]) < cutoff]
    if ids:
        db.table("touches").update({"status": "approved", "send_at": None}).in_("id", ids).eq("status", "scheduled").execute()
    return len(ids)


def _cancel(db, t: dict) -> None:
    db.table("touches").update({"status": "cancelled"}).eq("id", t["id"]).eq("status", "scheduled").execute()


def _apply_label(svc, thread: str, out: Counter) -> None:
    """Best effort: a label problem never changes a sent touch."""
    try:
        lid = label_id(svc)
        if not lid:
            raise LookupError("label not found")
        label_thread(svc, thread, lid)
    except Exception as e:
        out["label_failed"] += 1
        print(f"label failed: {e}")


def send_scheduled(db, gmail_for, mailbox: dict, now: datetime, settings: Settings, anytime: bool = False, recheck=None) -> dict[str, int]:
    """Send scheduled touches whose send_at has come. Re-checks stop/suppression, claims scheduled -> sending atomically, then drafts and sends the stored text."""
    out: Counter = Counter()
    recheck = recheck or recheck_email
    suppressed, contacted = _blocklists(db)
    svc = gmail_for(mailbox["address"])
    due = [t for t in _touches(db, mailbox["id"], "scheduled") if datetime.fromisoformat(t["send_at"]) <= now]
    for t in sorted(due, key=lambda t: (-t["touch_no"], t["send_at"])):
        lead = t["leads"]
        blocked = blocked_reason(lead, suppressed, contacted if t["touch_no"] == 1 else set())
        if lead["status"] in STOPPED or blocked:
            _cancel(db, t)
            if blocked == "suppressed" and lead["status"] not in STOPPED:  # an unsubscribed/bounced lead keeps its own status
                db.table("leads").update({"status": Status.SUPPRESSED.value, "reject_reason": blocked}).eq("id", t["lead_id"]).execute()
            out["cancelled"] += 1
            continue
        if not (anytime or in_window(now, lead.get("tz"))):
            out["deferred"] += 1
            continue
        if t["touch_no"] == 1 and t["scheduled_for"] and date.fromisoformat(t["scheduled_for"]) < now.date() - timedelta(days=PARKED_DAYS):  # parked: re-check the address; a pass resets the date
            try:
                problem = recheck(db, t["lead_id"], lead["owner_email"])
            except Exception as e:  # out of credits or API trouble: fail closed, the touch stays scheduled
                print(f"send: email re-check failed for touch {t['id']}: {type(e).__name__}: {e}")
                out["recheck_error"] += 1
                continue
            if problem:
                db.table("touches").update({"status": "held", "problems": [problem], "approved_at": None}).eq("id", t["id"]).eq("status", "scheduled").execute()
                out["held"] += 1
                continue
            db.table("touches").update({"scheduled_for": now.date().isoformat()}).eq("id", t["id"]).execute()
        if not db.table("touches").update({"status": "sending"}).eq("id", t["id"]).eq("status", "scheduled").execute().data:
            continue  # another sender claimed it
        try:
            reply_to = next((m["headers"].get("message-id") for m in thread_messages(svc, t["gmail_thread_id"])), None) if t["touch_no"] > 1 else None  # no id: still threads by threadId
            draft = create_draft(svc, lead["owner_email"], t["subject"], t["body"], t["gmail_thread_id"], reply_to)
            db.table("touches").update({"gmail_draft_id": draft, "gmail_thread_id": draft_thread_id(svc, draft)}).eq("id", t["id"]).execute()  # before the send: a stranded touch still has its thread
        except Exception:
            db.table("touches").update({"status": "scheduled"}).eq("id", t["id"]).execute()
            out["errors"] += 1
            continue
        try:
            thread = send_draft(svc, draft)
        except Exception:
            db.table("touches").update({"gmail_draft_id": draft}).eq("id", t["id"]).execute()  # stays `sending`: the owner decides (Mark sent / Mark failed)
            out["stranded"] += 1
            continue
        db.table("touches").update({"status": "sent", "sent_at": now.isoformat(), "gmail_draft_id": draft, "gmail_thread_id": thread}).eq("id", t["id"]).execute()
        _apply_label(svc, thread, out)
        if t["touch_no"] == 1:
            db.table("leads").update({"status": Status.SENT.value, "mail_host": mail_host(lead["owner_email"].rsplit("@", 1)[-1])}).eq("id", t["lead_id"]).execute()
            contacted |= {v.lower() for v in (lead["owner_email"], lead["domain"]) if v}  # a second Touch 1 to this company in the same run is blocked
        out["sent"] += 1
        if _email_risk(t) == 2:
            out["risky"] += 1
    return dict(out)


def should_pause(sent: int, bounced: int, complaints: int, *, rate: float = 0.03, min_sends: int = 50, min_bounces: int = 3) -> bool:
    """Any complaint pauses. A bounce rate only counts once there are enough sends and enough bounces to mean something."""
    return complaints >= 1 or (sent >= min_sends and bounced >= min_bounces and bounced / sent > rate)


def _day(ts: str | None) -> str:
    return (ts or "")[:10]


def _auto_pause(db, mailbox: dict, now: datetime, s: Settings) -> bool:
    """Pause the mailbox when too many of its latest first emails (inside the last week of sends) bounced."""
    since = max((now.date() - timedelta(days=WINDOW_DAYS)).isoformat(), mailbox.get("ramp_from") or "")  # clearing a pause sets ramp_from: the old bounces must not re-pause it
    firsts = sorted((t for t in _touches(db, mailbox["id"], "sent", since) if t["touch_no"] == 1), key=lambda t: t["sent_at"] or "", reverse=True)[:FIRST_EMAIL_WINDOW]
    bounced = sum(t["leads"]["status"] == Status.BOUNCED.value for t in firsts)
    if not should_pause(len(firsts), bounced, 0, rate=s.pause_bounce_rate, min_sends=s.pause_min_sends, min_bounces=s.pause_min_bounces):
        return False
    db.table("mailboxes").update({"paused": True, "paused_reason": f"{bounced} of the last {len(firsts)} first emails bounced"}).eq("id", mailbox["id"]).execute()
    return True


def _is_auth_failure(e: Exception) -> bool:
    """A token problem the owner must fix (re-authorise): pause. Anything else (LLM, 5xx, timeout, DB) is transient."""
    from google.auth.exceptions import RefreshError
    from googleapiclient.errors import HttpError

    if isinstance(e, HttpError) and e.resp.status == 403:  # Gmail also sends 403 for rate limits and backend hiccups: transient, not a token problem
        return not any(r in str(e.content).lower() for r in ("ratelimitexceeded", "backenderror"))
    return isinstance(e, RefreshError) or (isinstance(e, HttpError) and e.resp.status == 401) or (isinstance(e, RuntimeError) and str(e).startswith("Gmail token"))


def _is_fixture(mb: dict) -> bool:
    """DB tests insert @example.com mailboxes into the real table; the live worker (skip_fixtures=True) must never read or pause them (no Gmail token exists for them)."""
    return mb["address"].lower().endswith("@example.com")


def _holiday(db, now: datetime) -> bool:
    a, b = setting("send_pause_from", db), setting("send_pause_to", db)
    return bool(a and b) and a <= now.astimezone(ZoneInfo("America/Chicago")).date().isoformat() <= b


def send_tick(db, gmail_for, llm, now: datetime | None = None, settings: Settings | None = None, force: bool = False, anytime: bool = False, mailbox_id: str | None = None, skip_fixtures: bool = False, **fetchers) -> dict:
    """One scheduler pass: read replies and bounces first (a lead who said stop is cancelled before it can send), then per unpaused mailbox auto-pause, schedule, send. Does nothing while sending is off unless forced (terminal `send --confirm`)."""
    s, now = settings or get_settings(), (now or datetime.now(timezone.utc)).astimezone(timezone.utc)
    clear_cache()  # Pause must bite now, not after the settings cache expires
    if not (force or setting("sending_on", db)):
        return {"off": 1}
    anytime = anytime or bool(setting("send_anytime", db))  # rehearsal switch: ignore the weekday/local-hours window
    bad0 = _bad_tz
    out: dict = {"replies": Counter(), "scheduled": 0, "send": Counter()}
    for mb in db.table("mailboxes").select("*").execute().data:
        if mb["paused"] or (mailbox_id and mb["id"] != mailbox_id) or (skip_fixtures and _is_fixture(mb)):
            continue
        last = mb.get("replies_checked_at")
        try:
            svc = gmail_for(mb["address"])
            # A reply or bounce that lands inside the 10-minute window is seen at the next read: accepted, a stop still beats the next Touch by minutes.
            if force or not last or datetime.fromisoformat(last) <= now - timedelta(minutes=REPLIES_EVERY_MINUTES):
                out["replies"].update(run_replies(db, gmail_for, llm, mailbox_id=mb["id"], **fetchers))
                db.table("mailboxes").update({"replies_checked_at": now.isoformat()}).eq("id", mb["id"]).execute()
        except Exception as e:
            if not _is_auth_failure(e):  # transient: skip this mailbox this tick (no sending on unread replies), try again next tick
                print(f"send tick: {mb['address']}: replies read failed: {type(e).__name__}: {e}")
                continue
            # spec 5.4: a failing Gmail token pauses this mailbox and says why; sending_on is untouched
            db.table("mailboxes").update({"paused": True, "paused_reason": f"gmail: {type(e).__name__}: {str(e)[:120]}"}).eq("id", mb["id"]).execute()
            out["paused"] = out.get("paused", 0) + 1
            continue
        if _auto_pause(db, mb, now, s):
            out["paused"] = out.get("paused", 0) + 1
            continue
        if _holiday(db, now):
            out["holiday"] = 1
            continue
        db.table("mailboxes").update({"allowance_today": today_allowance(db, mb, now.date(), s), "allowance_date": now.date().isoformat()}).eq("id", mb["id"]).execute()  # the Send page shows this, not its own formula
        respread_stale(db, mb, now)
        out["scheduled"] += schedule_approved(db, mb, now, s, anytime=anytime)
        out["send"].update(send_scheduled(db, lambda _: svc, mb, now, s, anytime=anytime))
    out["replies"], out["send"] = dict(out["replies"]), dict(out["send"])
    out["bad_tz"] = _bad_tz - bad0
    return out
