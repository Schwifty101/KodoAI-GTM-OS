"""One-off (Touch 1 rewrite spec 5.7 step 4): replace the unsent Touch 1 drafts that still carry the old text ("We've worked with ...").
Usage: PYTHONPATH=. uv run python scripts/replace_old_touch1.py [--confirm]   (dry run unless --confirm; prints lead names and counts, never an address)

A conversion_recovery lead gets the fixed text of its arm, back to `drafted` (or `held` if a check fails), approval cleared: the owner approves again in the UI.
Any other vector has no fixed text, so its touch is cancelled and its lead goes back from `drafted` to `selected`. Sent, sending and cancelled touches are never changed."""
from __future__ import annotations

import argparse
from datetime import date

from gtm.db import fetch_all, get_db
from gtm.draft import _skip, _with_footer, check_draft, check_subject, opener_for, owner_first_name, render_touch1

REPLACEABLE = ["drafted", "held", "edited", "approved", "scheduled"]
OLD_TEXT = "body.ilike.%We've worked with%,body.ilike.%We’ve worked with%"  # straight and curly apostrophe
VERB = {"replaced": ("replaced", "would replace"), "cancelled_other_vector": ("cancelled", "would cancel")}


def _leads_by_id(db, ids: list[str]) -> dict[str, dict]:
    out = {}
    for i in range(0, len(ids), 100):
        for r in db.table("leads").select("id,name,owner_name,vector,status").in_("id", ids[i : i + 100]).execute().data:
            out[r["id"]] = r
    return out


def replace(db, confirm: bool, today: date, only_lead_ids: set[str] | None = None) -> dict[str, int]:  # `today` is part of the planned interface, unused
    """`only_lead_ids` limits the run to those leads (tests); the CLI never sets it."""
    counts = {"replaced": 0, "cancelled_other_vector": 0, "left_alone": 0}
    touches = fetch_all(lambda: db.table("touches").select("id,lead_id,status,subject,body").eq("touch_no", 1).or_(OLD_TEXT).order("id"))
    touches = [t for t in touches if only_lead_ids is None or t["lead_id"] in only_lead_ids]
    leads = _leads_by_id(db, sorted({t["lead_id"] for t in touches if t["status"] in REPLACEABLE}))
    for t in touches:
        if t["status"] not in REPLACEABLE:
            counts["left_alone"] += 1  # sending, sent, cancelled: never changed
            continue
        lead = leads[t["lead_id"]]
        same = lambda q: q.eq("id", t["id"]).in_("status", REPLACEABLE).eq("subject", t["subject"]).eq("body", t["body"])  # noqa: E731  a change that landed meanwhile wins
        if lead["vector"] == "conversion_recovery":
            try:
                d = render_touch1(opener_for(lead["id"]), owner_first_name(lead["owner_name"]), lead["name"], lead["vector"])
            except ValueError as e:
                _skip(lead, str(e))
                counts["left_alone"] += 1
                continue
            problems = check_draft(d["body"], 1) + check_subject(d["subject"], 1)
            change = {"subject": d["subject"], "body": _with_footer(d["body"]), "objective": d["objective"], "problems": problems,
                      "status": "held" if problems else "drafted", "approved_at": None, "send_at": None, "opener": opener_for(lead["id"])}
            key = "replaced"
        else:
            change, key = {"status": "cancelled"}, "cancelled_other_vector"
        if confirm and not same(db.table("touches").update(change)).execute().data:
            counts["left_alone"] += 1  # changed while we ran: not counted as done
            print(f"left alone {lead['name']}: changed during the run")
            continue
        if confirm and key == "cancelled_other_vector" and lead["status"] == "drafted":
            db.table("leads").update({"status": "selected"}).eq("id", lead["id"]).eq("status", "drafted").execute()
        counts[key] += 1
        print(f"{VERB[key][not confirm]} {lead['name']} ({t['status']}, vector {lead['vector']})")
    return counts


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--confirm", action="store_true", help="write the changes (default: dry run)")
    args = ap.parse_args()
    counts = replace(get_db(), args.confirm, date.today())
    print(counts)
    if not args.confirm:
        print("dry run: nothing written; rerun with --confirm after the owner approves the new text")


if __name__ == "__main__":
    main()
