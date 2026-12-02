"""Pilot: try Prospeo then Harvest on the leads waiting on the Queue tab. Dry run unless --confirm.
Leads that get a verified email become `enriched` and leave the Queue (their sheet_rows state becomes `verified`);
every other lead stays `no_buyer` and `waiting`, untouched, for the owner's ContactOut run.
Usage: PYTHONPATH=. uv run python scripts/queue_pilot.py [--n 30] [--harvest-budget 0.30] [--confirm]"""

from __future__ import annotations

import argparse
from collections import Counter, defaultdict

from gtm.cli import serper_search
from gtm.config import get_settings
from gtm.db import fetch_all, get_db
from gtm.enrich import run_enrich
from gtm.harvest import HarvestClient, harvest_finder
from gtm.prospeo import ProspeoClient, prospeo_finder
from gtm.sheet_queue import queue_order

COLS = "id,batch_id,name,owner_name,owner_title,owner_linkedin,review_count,rating,status"


def pick(db, n: int) -> list[dict]:
    waiting = [r["lead_id"] for r in fetch_all(lambda: db.table("sheet_rows").select("lead_id").eq("queue_state", "waiting").order("id")) if r["lead_id"]]
    leads = [r for i in range(0, len(waiting), 100) for r in db.table("leads").select(COLS).in_("id", waiting[i:i + 100]).execute().data]
    ok = [l for l in leads if l["status"] == "no_buyer" and (l["owner_name"] or "").strip() and l["owner_title"]]
    return queue_order(ok)[:n]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=30)
    ap.add_argument("--harvest-budget", type=float, default=0.30)
    ap.add_argument("--confirm", action="store_true")
    a = ap.parse_args()
    db, s = get_db(), get_settings()
    leads = pick(db, a.n)
    by_batch: dict[str, set[str]] = defaultdict(set)
    for l in leads:
        by_batch[l["batch_id"]].add(l["id"])
    print(f"{len(leads)} waiting Queue leads in {len(by_batch)} batches; Prospeo then Harvest (budget ${a.harvest_budget:.2f})")
    if not a.confirm:
        print("dry run: nothing spent or written (add --confirm)")
        return
    harvest = HarvestClient(s.harvest_api_key, a.harvest_budget)
    finders = [prospeo_finder(ProspeoClient(s.prospeo_api_key)), harvest_finder(harvest, serper_search)]
    total: Counter = Counter()
    for batch, ids in by_batch.items():
        total.update(run_enrich(db, finders, batch, retry_no_buyer=True, named_only=True, only_ids=ids))
    ids = [l["id"] for l in leads]
    now = [r for i in range(0, len(ids), 100) for r in db.table("leads").select("id,status,email_source").in_("id", ids[i:i + 100]).execute().data]
    won = [r for r in now if r["status"] == "enriched"]
    for r in won:
        db.table("sheet_rows").update({"queue_state": "verified"}).eq("lead_id", r["id"]).execute()
    print("run_enrich:", dict(total))
    print("verified emails found:", len(won), "by source:", dict(Counter(r["email_source"] for r in won)))
    print(f"harvest spent ${harvest.spent:.3f}; the rest stay waiting on the Queue for ContactOut")


if __name__ == "__main__":
    main()
