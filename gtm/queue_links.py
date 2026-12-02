"""Find the owner's LinkedIn profile for leads waiting on the Queue tab: Serper finds the URL, Harvest (no email search) confirms name and company."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor

import httpx

from gtm.budget import BudgetExceeded
from gtm.harvest import HarvestBudget, HarvestClient, _same
from gtm.owner_search import _about_business
from gtm.sheet_queue import queue_order
from gtm.db import fetch_all

WORKERS = 8
_COLS = "id,name,domain,city,owner_name,owner_linkedin,review_count,rating"


def _candidates(db) -> list[dict]:
    ids = [r["lead_id"] for r in fetch_all(lambda: db.table("sheet_rows").select("lead_id").eq("queue_state", "waiting").order("id")) if r["lead_id"]]
    out = []
    for i in range(0, len(ids), 100):
        out += (db.table("leads").select(_COLS).in_("id", ids[i:i + 100]).eq("status", "no_buyer")
                .not_.is_("owner_name", "null").is_("owner_linkedin", "null").execute().data)
    return queue_order([l for l in out if (l["owner_name"] or "").strip()])


def run_queue_links(db, serper_search, harvest: HarvestClient, limit: int | None = None, confirm: bool = False) -> dict[str, int]:
    leads = _candidates(db)[:limit]
    if not confirm:
        return {"candidates": len(leads)}
    counts = {"candidates": len(leads), "no_url": 0, "rejected": 0, "saved": 0, "budget_stop": 0, "net_error": 0}

    def one(lead: dict) -> str:
        try:
            res = serper_search(f'"{lead["owner_name"]}" {lead["name"]} {lead.get("city") or ""} linkedin')
            url = next((r["link"] for r in res if "linkedin.com/in/" in r["link"]), None)
            if not url:
                return "no_url"
            url = url.split("?")[0].rstrip("/")
            p = harvest.profile(url, find_email=False)
        except (HarvestBudget, BudgetExceeded):
            return "budget_stop"
        except httpx.HTTPError:
            return "net_error"
        words = lead["owner_name"].split()
        first, last, biz = words[0], words[-1], {**lead, "domain": lead.get("domain") or ""}
        companies = [c.get("companyName") or "" for c in (p or {}).get("currentPosition") or []]
        if not p or not (_same(p.get("firstName"), first) and _same(p.get("lastName"), last)) or not any(_about_business(c, biz) for c in companies if c):
            return "rejected"
        db.table("leads").update({"owner_linkedin": url}).eq("id", lead["id"]).execute()
        return "saved"

    with ThreadPoolExecutor(WORKERS) as pool:
        for r in pool.map(one, leads):
            counts[r] = 1 if r == "budget_stop" else counts[r] + 1
    return counts
