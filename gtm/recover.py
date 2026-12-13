"""ZeroBounce second opinion on emails Hunter's rule rejected (owner decision 2026-12-14, after a 32-lead sample found about half valid).
A no_buyer lead with a named decision-maker and a non-role email that nobody has checked with ZeroBounce gets one check. The answer is saved
on the lead. `valid` moves it to `enriched` (email_verified true, email_source `zb-recovered`, so Metrics shows its bounces apart); any other answer
only saves the verdict. Dry run counts the candidates; --confirm spends one ZeroBounce credit each."""

from __future__ import annotations

import sys
import time

import httpx

from gtm.budget import BudgetExceeded
from gtm.buyer import is_decision_maker, is_role_email
from gtm.costs import spend_context
from gtm.db import fetch_all
from gtm.select import _blocklists, blocked_reason
from gtm.status import Status
from gtm.zerobounce import ZeroBounceError

SOURCE = "zb-recovered"


def candidates(db) -> list[dict]:
    rows = fetch_all(lambda: db.table("leads").select("id,batch_id,place_id,domain,owner_name,owner_title,owner_email,zb_status").eq("status", Status.NO_BUYER.value).order("id"))
    suppressed, contacted = _blocklists(db)
    return [r for r in rows
            if not r["place_id"].startswith(("TEST_", "REHEARSAL_")) and (r.get("owner_name") or "").strip() and r.get("owner_email")
            and is_decision_maker(r.get("owner_title")) and not is_role_email(r["owner_email"]) and not r.get("zb_status")
            and not blocked_reason(r, suppressed, contacted)]


def run_recover(db, zb, limit: int | None = None, confirm: bool = False) -> dict[str, int]:
    rows = candidates(db)[:limit]
    if not confirm:
        return {"candidates": len(rows)}
    counts: dict[str, int] = {"candidates": len(rows), "recovered": 0, "not_valid": 0, "errors": 0, "budget_stop": 0}
    for r in rows:
        try:
            with spend_context(batch_id=r["batch_id"], lead_id=r["id"]):
                z = zb(r["owner_email"])
        except BudgetExceeded:
            counts["budget_stop"] = len(rows) - counts["recovered"] - counts["not_valid"] - counts["errors"]  # the daily cap: the rest wait
            break
        except ZeroBounceError as e:
            counts["errors"] += 1
            if counts["errors"] == 1:
                print(f"recover: ZeroBounce check failed: {e}", file=sys.stderr)
            continue
        patch = {"zb_status": z["status"], "zb_sub_status": z["sub_status"], "zb_checked_at": z["checked_at"]}
        if z["status"] == "valid":
            patch |= {"status": Status.ENRICHED.value, "email_verified": True, "email_source": SOURCE}
            counts["recovered"] += 1
        else:
            counts["not_valid"] += 1
        for attempt in range(3):  # a long pass can hit a database read timeout: retry the write, the paid answer must not be lost
            try:
                db.table("leads").update(patch).eq("id", r["id"]).execute()
                break
            except httpx.HTTPError:
                if attempt == 2:
                    raise
                time.sleep(2)
    if counts["errors"] and not (counts["recovered"] or counts["not_valid"]):
        raise RuntimeError(f"ZeroBounce: all {counts['errors']} checks failed, nothing was recovered")
    return counts
