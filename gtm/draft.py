"""Draft pass: Touch 1 from one of two fixed texts (no model call), Touch 2 and 3 from fixed templates, all under mechanical checks. Nothing here sends."""

from __future__ import annotations

import hashlib
import re
import sys
from datetime import date, timedelta

from gtm.config import Settings, get_settings
from gtm.db import fetch_all
from gtm.mailboxes import assign_mailbox
from gtm.select import _blocklists, blocked_reason
from gtm.costs import spend_context
from gtm.status import Status

# The old named-client list (MedSpa Touch-1 prompt 8b, removed 2026-11-30): never state past work or clients unless the owner confirms it in the rules file.
BLOCKED_NAMES = ["Rolls-Royce", "Saudi Aramco", "Patagonia", "Almarai", "Repligen", "Saudi Investment Bank", "MagPaiAnalytics", "TalisAI",
                 "Art of Education", "Kbean", "OrderCircle", "AirTrail"]
PAST_WORK = re.compile(r"we've worked with|we work with|worked with|our clients|clients like|customers like")
BANNED = ["i wanted to reach out", "i hope this finds you well", "touch base", "circle back", "quick question", "reach out", "synergy", "leverage",
          "best-in-class", "cutting-edge", "game-changing", "unlock", "empower", "seamless", "turnkey", "pain points"]
OFFER = re.compile(r"\b(demo|meeting|free trial|trial|audit|calendar|schedule a|book a (call|time)|15[- ]minute|quick call|hop on a call)\b", re.I)
SOFT_OUT = re.compile(r"\b(no worries|or not|if not|not right now|no pressure)\b", re.I)
LIMITS = {1: (45, 70), 2: (10, 35), 3: (15, 40)}  # words; Touch 1 counts everything, Touch 2 and 3 exclude greeting and signature
OFFSETS = {1: 0, 2: 3, 3: 7}
# The two Touch 1 texts. They must stay identical to "Touch 1 openers (2026-11-30)" in MedSpa/KodoAI-Cold-Outreach-Writing-Rules.md (tests compare them).
OPENERS = {
    "story": """{First},

I'm Soban, founder of KodoAI. I once asked a clinic about a treatment and got a call back more than a month later. I'd lost interest by then.

I build custom AI systems that answer new inquiries fast, including after hours.

Is getting inquiries to a booking something you're working on right now?

Soban | Founder, KodoAI""",
    "outcome": """{First},

I'm Soban, founder of KodoAI. I build custom AI systems. They reply to new inquiries fast, including after hours, so more of them turn into booked appointments.

I build around the handoff between an inquiry landing and someone booking.

Is that something you're working on right now?

Soban | Founder, KodoAI""",
    "builder": """{First},

I'm Soban, founder of KodoAI. I build custom AI systems. One runs inquiries and intake for a firm and is in use there.

I build around the handoff between an inquiry landing and someone booking.

Is that something you're working on right now?

Soban | Founder, KodoAI""",
}
ARMS = ("story", "outcome")  # new leads only; the order maps the hash parity. "builder" (2026-11-30 to 2026-12-08) is retired but stays in OPENERS for touches already tagged with it
TOUCH1_VECTORS = {"conversion_recovery": ("getting inquiries to a booking", "inquiry follow-up")}  # vector -> (objective, subject topic); other vectors have no text yet


def touch_date(first_sent: date, touch_no: int) -> date:
    if touch_no not in OFFSETS:
        raise ValueError("there is no Touch 4")
    return first_sent + timedelta(days=OFFSETS[touch_no])


def footer(s: Settings) -> str:
    return "\n".join(v for v in (s.ad_disclosure, s.opt_out_line, s.postal_address) if v)


def _split(text: str) -> tuple[str | None, list[str], str | None]:
    paras = [p.strip() for p in text.strip().split("\n\n") if p.strip()]
    greeting = paras[0] if paras and paras[0].endswith(",") and len(paras[0].split()) <= 3 else None
    sig = paras[-1] if len(paras) > 1 and paras[-1].startswith("Soban") else None
    body = paras[(1 if greeting else 0): (len(paras) - 1 if sig else len(paras))]
    return greeting, body, sig


def check_draft(text: str, touch_no: int = 1) -> list[str]:
    """Mechanical rules from MedSpa/KodoAI-Cold-Outreach-Writing-Rules.md. Returns problem codes; empty means clean."""
    greeting, body, sig = _split(text)
    body_text = " ".join(body)
    problems = []
    if not greeting:
        problems.append("missing_greeting")
    if not sig or (touch_no == 1 and sig != "Soban | Founder, KodoAI"):
        problems.append("missing_signature")
    lo, hi = LIMITS[touch_no]
    n = len(text.split()) if touch_no == 1 else len(body_text.split())
    if n < lo:
        problems.append("too_short")
    if n > hi:
        problems.append("too_long")
    if touch_no == 1 and len(body) < 3:
        problems.append("paragraphs")  # intro, offer line, question: never one block
    sentences = [s for s in re.split(r"(?<=[.?!])\s+", body_text) if s]
    if touch_no == 1 and not 5 <= len(sentences) <= 8:
        problems.append("sentence_count")
    if body_text.count("?") != 1 or not sentences or not sentences[-1].endswith("?"):
        problems.append("not_one_question")
    low = text.lower().replace("\u2019", "'").replace("\u2018", "'")  # curly apostrophes must not hide a past-work claim
    if "—" in text:
        problems.append("em_dash")
    if any(b in low for b in BANNED) or re.search(r"\bsolutions?\b", low):
        problems.append("banned_phrase")
    if OFFER.search(body_text):
        problems.append("offer")
    if re.search(r"\d", body_text):
        problems.append("number")
    if "bluegile" in low:
        problems.append("bluegile")
    if re.search(r"our customers|trusted by|clients include|customers include", low):
        problems.append("client_phrasing")
    if PAST_WORK.search(low) or any(n.lower() in low for n in BLOCKED_NAMES):
        problems.append("past_work_claim")  # any touch: no claim about past work or clients
    if touch_no == 1 and sentences and SOFT_OUT.search(sentences[-1]):
        problems.append("soft_opt_out")
    return problems


def check_subject(subject: str, touch_no: int) -> list[str]:
    """Touch 1 subjects are `Company / topic`; follow-ups reuse the thread subject (`Re: ...`)."""
    return ["bad_subject"] if touch_no == 1 and not re.match(r"^.+ / .+$", subject or "") else []


def strip_footer(body: str) -> str:
    f = footer(get_settings())
    return body[: -len(f)].rstrip() if f and body.endswith(f) else body


def owner_first_name(owner_name: str | None) -> str:
    """First word of the owner's name; `dana` and `DANA` become `Dana`, mixed case such as `DeAnna` stays as written.
    No name, or a first word ending in a period (a title such as `Dr.` or an initial), raises: the lead is skipped, not greeted `Dr.,`."""
    words = (owner_name or "").split()
    if not words or words[0].endswith("."):
        raise ValueError("no owner name")
    w = words[0]
    return w.capitalize() if w.islower() or w.isupper() else w


def opener_for(lead_id: str) -> str:
    """Stable near 50/50 split: the parity of the first byte of the id's SHA-256."""
    return ARMS[hashlib.sha256(lead_id.encode()).digest()[0] % len(ARMS)]


def render_touch1(opener: str, first_name: str, company: str, vector: str | None) -> dict:
    if opener not in OPENERS:
        raise ValueError(f"unknown opener {opener!r}")
    if vector not in TOUCH1_VECTORS:
        raise ValueError(f"no Touch 1 text for vector {vector!r}")
    objective, topic = TOUCH1_VECTORS[vector]
    return {"subject": f"{company} / {topic}", "body": OPENERS[opener].replace("{First}", first_name), "objective": objective}


def build_followup(touch_no: int, first_name: str, company: str, objective: str) -> str:
    if touch_no == 2:
        return f"{first_name},\n\nIs {objective} something you're working on right now, or is it not a priority?\n\nSoban"
    if touch_no == 3:  # a plain goodbye: no claim, no scarcity (spec 5.4 option B); `company` is unused but kept in the signature
        return f"{first_name},\n\nI'll stop writing after this one. Is {objective} worth revisiting later, or should I close it out?\n\nSoban"
    raise ValueError("only Touch 2 and 3 are templates; there is no Touch 4")


def _with_footer(body: str) -> str:
    f = footer(get_settings())
    return f"{body}\n\n{f}" if f else body


def _store(db, lead: dict, touch_no: int, subject: str, body: str, objective: str, today: date, status: str = "drafted",
           problems: list[str] | None = None, thread_id=None, opener: str | None = None) -> None:
    db.table("touches").insert({"lead_id": lead["id"], "touch_no": touch_no, "status": status, "gmail_thread_id": thread_id, "problems": problems or [],
                                "subject": subject, "body": body, "objective": objective, "scheduled_for": today.isoformat(), "opener": opener}).execute()


def _skip(lead: dict, why: str) -> None:
    print(f"skipped {lead.get('name')}: {why}", file=sys.stderr)


def run_draft(db, batch_id: str | None, today: date, only_mailboxes: set[str] | None = None, batch_no: int | None = None) -> int:
    """Exactly one of `batch_id` (an intake batch) or `batch_no` (an outreach batch, which spans intake batches)."""
    if (batch_id is None) == (batch_no is None):
        raise ValueError("pass exactly one of batch_id and batch_no")
    q = db.table("leads").select("*").eq("status", Status.SELECTED.value).eq("approved", True)
    rows = (q.eq("batch_id", batch_id) if batch_id is not None else q.eq("batch_no", batch_no)).execute().data
    suppressed, contacted = _blocklists(db)
    has_t1 = {t["lead_id"] for i in range(0, len(rows), 100)
              for t in db.table("touches").select("lead_id").eq("touch_no", 1).in_("lead_id", [r["id"] for r in rows[i:i + 100]]).execute().data}
    done = 0
    for lead in rows:
        if lead["id"] in has_t1:  # (lead_id, touch_no) is unique: a second Touch 1 would crash the whole job; the owner decides what to do with the old one
            _skip(lead, "already has a Touch 1")
            db.table("leads").update({"reject_reason": "touch1_exists"}).eq("id", lead["id"]).execute()
            continue
        blocked = blocked_reason(lead, suppressed, contacted)
        if blocked:
            db.table("leads").update({"status": Status.SUPPRESSED.value, "reject_reason": blocked} if blocked == "suppressed" else {"reject_reason": blocked}).eq("id", lead["id"]).execute()
            continue
        opener = opener_for(lead["id"])
        try:
            first = owner_first_name(lead["owner_name"])
        except ValueError as e:
            _skip(lead, str(e))
            db.table("leads").update({"reject_reason": "no_owner_name"}).eq("id", lead["id"]).execute()  # stays `selected` and approved; /drafts lists it as skipped
            continue
        try:
            d = render_touch1(opener, first, lead["name"], lead.get("vector"))
        except ValueError as e:
            _skip(lead, str(e))
            db.table("leads").update({"reject_reason": "no_touch1_text"}).eq("id", lead["id"]).execute()  # no fixed text for this vector yet
            continue
        problems = check_draft(d["body"], 1) + check_subject(d["subject"], 1)  # safety net: the fixed texts and the checks must agree
        assign_mailbox(db, lead["id"], today, only_mailboxes)
        _store(db, lead, 1, d["subject"], _with_footer(d["body"]), d["objective"], today, "held" if problems else "drafted", problems, opener=opener)
        db.table("leads").update({"status": Status.DRAFTED.value, "reject_reason": None}).eq("id", lead["id"]).execute()  # clears an earlier skip code
        done += 1
    return done


def run_followups(db, today: date) -> int:
    """Draft Touch 2 (Day 3) and Touch 3 (Day 7) in the Touch 1 thread. A reply, bounce or opt-out leaves the lead out of `sent`, so it stops here."""
    suppressed, _ = _blocklists(db)  # only opt-outs matter mid-sequence: we have of course already contacted these leads
    done = 0
    for lead in fetch_all(lambda: db.table("leads").select("*").eq("status", Status.SENT.value).order("id")):
        touches = {t["touch_no"]: t for t in db.table("touches").select("*").eq("lead_id", lead["id"]).execute().data}
        t1 = touches.get(1)
        if not t1 or t1["status"] != "sent" or not t1.get("sent_at"):
            continue
        n = 2 if 2 not in touches else 3 if 3 not in touches and touches[2]["status"] in ("sent", "cancelled") else None  # a skipped or cancelled Touch 2 must not strand Touch 3
        if n is None or today < touch_date(date.fromisoformat(t1["sent_at"][:10]), n):
            continue
        if blocked_reason(lead, suppressed, set()):
            continue
        try:
            first = owner_first_name(lead["owner_name"])
        except ValueError as e:  # a bad name on one sent lead must not fail the whole pass
            _skip(lead, str(e))
            continue
        with spend_context(lead_id=lead["id"]):
            subject = "Re: " + re.sub(r"^Re:\s*", "", t1["subject"])
            body = build_followup(n, first, lead["name"], t1["objective"])
            _store(db, lead, n, subject, _with_footer(body), t1["objective"], today, thread_id=t1["gmail_thread_id"])  # In-Reply-To is resolved at send time
        done += 1
    return done
