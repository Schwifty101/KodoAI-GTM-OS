"""Select pass: rules decide who is emailable; the model only phrases the one-line reason shown on the Review page."""

from __future__ import annotations

import sys
from datetime import date

from gtm.budget import BudgetExceeded
from gtm.db import fetch_all
from gtm.neverbounce import NeverBounceError, nb_check, nb_passes
from gtm.recontact import OPEN_TOUCH_STATUSES, keys as row_keys, lead_released, released_keys
from gtm.settings_store import setting
from gtm.signals import VECTORS
from gtm.costs import spend_context
from gtm.status import Status

REASON_SYSTEM = (
    "Write one plain sentence (at most 25 words) saying why this med spa is worth emailing, using only the facts given. "
    'Reply with JSON {"reason": str}. No numbers beyond the ones given and no claims about their performance.'
)

NB_REJECT = {"invalid", "disposable"}  # decided for good; catchall is decided by nb_passes (it depends on the mail host); unknown is tried again


def blocked_reason(lead: dict, suppressed: set[str], contacted: set[str]) -> str | None:
    """One entry (an email or a domain) blocks the whole company: MedSpa allows one Touch 1 per company."""
    email = (lead.get("owner_email") or "").lower()
    keys = {email, email.split("@")[-1], (lead.get("domain") or "").lower()} - {""}
    return "suppressed" if keys & suppressed else "already_contacted" if keys & contacted else None


def select_decision(lead: dict, suppressed: set[str], contacted: set[str]) -> tuple[bool, str]:
    """(selected?, code). suppressed and contacted hold lowercase emails AND domains, so one entry blocks a whole company."""
    if lead.get("status") != Status.SIGNALLED.value:
        return False, "not_signalled"
    email = (lead.get("owner_email") or "").lower()
    if not email or lead.get("email_verified") is not True:
        return False, "no_email"
    blocked = blocked_reason(lead, suppressed, contacted)
    if blocked:
        return False, blocked
    handoff = (lead.get("signal") or {}).get("relevant_handoff")
    if lead.get("vector") not in VECTORS or not handoff:
        return False, "no_handoff"
    return True, "signal-led" if lead.get("signal_led") else "relevance-led"


def _fallback(lead: dict, lane: str) -> str:
    sig, handoff = lead["signal"].get("current_signal"), lead["signal"]["relevant_handoff"]
    return f"{sig['text']} ({sig['date']}); {handoff['text']}" if lane == "signal-led" and sig else f"No dated signal; {handoff['text']}"


def _reason(llm, lead: dict, lane: str) -> str:
    sig, handoff = lead["signal"].get("current_signal"), lead["signal"]["relevant_handoff"]
    facts = f"Business: {lead['name']}. Buyer: {lead.get('owner_title')}. Lane: {lane}. Vector: {lead['vector']}. Handoff: {handoff['text']}."
    if sig:
        facts += f" Signal ({sig['date']}): {sig['text']}."
    try:
        text = llm(REASON_SYSTEM, facts).get("reason")
    except Exception:
        text = None
    return text.strip() if isinstance(text, str) and text.strip() else _fallback(lead, lane)


def _recontact_on(db) -> bool:
    """Only the flag read may fail soft, and only toward off (nothing lifted = today's behaviour). Once the flag is on, errors propagate."""
    try:
        return setting("recontact_on", db) is True
    except Exception:
        return False


def _released_blocklists(db, today: date) -> tuple[set[str], set[str]]:
    """Recontact on: today's blocklists minus the keys the policy releases (see gtm/recontact.py). Any read error aborts the pass."""
    days, max_rounds = setting("recontact_days", db), setting("recontact_max_rounds", db)
    hist = fetch_all(lambda: db.table("contact_history").select("id,email,domain,outcome,last_sent_on,round").order("id"))  # first: it must fail before leads.round is read
    sup_rows = fetch_all(lambda: db.table("suppression").select("email,domain,reason").order("id"))
    suppressed = {k for r in sup_rows for k in row_keys(r["email"], r["domain"])} - released_keys(sup_rows, hist, today, days, max_rounds, early=frozenset(setting("recontact_early_release", db)))
    statuses = ["sent", *sorted(OPEN_TOUCH_STATUSES)]
    touches: dict[str, list[dict]] = {}
    for t in fetch_all(lambda: db.table("touches").select("lead_id,status,sent_at,outcome").in_("status", statuses).order("id")):
        touches.setdefault(t["lead_id"], []).append(t)
    sent = [lid for lid, ts in touches.items() if any(t["status"] == "sent" and t["outcome"] != "bounce" for t in ts)]  # a bounce never reached anyone
    contacted: set[str] = set()
    for i in range(0, len(sent), 100):
        for r in db.table("leads").select("id,owner_email,domain,status,place_id,round").in_("id", sent[i : i + 100]).execute().data:
            if not lead_released(r, touches[r["id"]], today, days, max_rounds):
                contacted |= row_keys(r["owner_email"], r["domain"])
    return suppressed, contacted


def _blocklists(db, today: date | None = None) -> tuple[set[str], set[str]]:
    if _recontact_on(db):
        return _released_blocklists(db, today or date.today())
    sup = set()
    for r in fetch_all(lambda: db.table("suppression").select("email,domain").order("id")):
        sup |= {v.lower() for v in (r["email"], r["domain"]) if v}
    sent = [t["lead_id"] for t in fetch_all(lambda: db.table("touches").select("lead_id,outcome").eq("status", "sent").order("id")) if t["outcome"] != "bounce"]  # a bounce never reached anyone, so the company is not contacted
    contacted = set()
    for i in range(0, len(sent), 100):
        for r in db.table("leads").select("owner_email,domain").in_("id", sent[i : i + 100]).execute().data:
            contacted |= {v.lower() for v in (r["owner_email"], r["domain"]) if v}
    return sup, contacted


def run_select(db, llm, batch_id: str, nb=nb_check) -> int:
    """A lead the rules pick gets one NeverBounce check and is selected only when nb_passes says so (valid, or catchall off a filter host).
    A saved valid or catchall answer is reused, not paid for again. invalid and disposable stay signalled for good (reject_reason nb_<result>);
    a catchall behind a filter, unknown, any error or a spent daily cap leave it signalled, and the paid ones are asked again only when unknown or failed."""
    rows = db.table("leads").select("*").eq("batch_id", batch_id).eq("status", Status.SIGNALLED.value).execute().data
    suppressed, contacted = _blocklists(db)
    selected, nb_stop, nb_errors, nb_ok = 0, False, [], 0
    for lead in rows:
        ok, code = select_decision(lead, suppressed, contacted)
        if ok:
            if lead.get("nb_result") in NB_REJECT:  # checked on an earlier select: no second charge
                db.table("leads").update({"reject_reason": f"nb_{lead['nb_result']}"}).eq("id", lead["id"]).execute()
                continue
            if lead.get("nb_result") in ("valid", "catchall"):  # checked on an earlier select: use the saved answer, no second charge
                checked = {"result": lead["nb_result"], "flags": lead.get("nb_flags") or [], "checked_at": lead.get("nb_checked_at")}
            else:
                if nb_stop:
                    continue
                try:
                    with spend_context(batch_id=batch_id, lead_id=lead["id"]):
                        checked = nb(lead["owner_email"])
                except BudgetExceeded:
                    nb_stop = True  # the daily cap: the rest wait for the next select
                    continue
                except NeverBounceError as e:
                    nb_errors.append(str(e))  # a missing key or an outage must not look like \"no good leads\"
                    continue
            nb_ok += 1
            record = {"nb_result": checked["result"], "nb_flags": checked["flags"], "nb_checked_at": checked["checked_at"]}
            if not nb_passes(checked["result"], lead["owner_email"]):
                db.table("leads").update({**record, "reject_reason": f"nb_{checked['result']}"}).eq("id", lead["id"]).execute()
                continue
            with spend_context(batch_id=batch_id, lead_id=lead["id"]):
                reason = _reason(llm, lead, code)
            patch = {"status": Status.SELECTED.value, "select_reason": reason, "reject_reason": None, **record}
            selected += 1
        elif code == "suppressed":
            patch = {"status": Status.SUPPRESSED.value, "reject_reason": code}
        else:
            patch = {"reject_reason": code}
        db.table("leads").update(patch).eq("id", lead["id"]).execute()
    if nb_errors and not nb_ok:  # every check failed (no key, an outage): fail the job so autopilot shows "errors" and retries, instead of finishing "done" with nothing selected
        raise RuntimeError(f"NeverBounce: all {len(nb_errors)} checks failed, nothing was selected (first error: {nb_errors[0]})")
    if nb_errors:
        print(f"select: {len(nb_errors)} NeverBounce checks failed, those leads wait for the next select (first error: {nb_errors[0]})", file=sys.stderr)
    return selected
