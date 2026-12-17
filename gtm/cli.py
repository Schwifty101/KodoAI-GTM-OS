"""`uv run python -m gtm.cli <pass> ...`: one command per pass."""

from __future__ import annotations

import argparse
import sys
from datetime import date

from gtm import budget
from gtm.budget import BudgetExceeded
from gtm.apify import MIN_CAP, run_places
from gtm.db import fetch_all, get_db
from gtm.tz import lead_tz
from gtm.clean import run_clean
from gtm.batches import BATCH_SIZE, assign_batches, renumber
from gtm.config import get_settings
from gtm.enrich import hunter_domain_finder, run_enrich, site_owner_finder
from gtm.harvest import HarvestClient, harvest_finder
from gtm.hunter import HunterPool
from gtm.jobs import enqueue
from gtm.import_history import parse_line, run_import
from gtm.llm import complete_json, complete_reply_json
from gtm.prospeo import ProspeoClient, prospeo_finder
from gtm.owner_search import search_owner_finder
from gtm.researcher import gemini_step, research_owner_finder
from gtm.search import serper_search
from gtm.sitescrape import fetch_with_fallback
from gtm.draft import run_draft, run_followups
from gtm.draftcheck import run_check_drafts
from gtm.redraft import run_redraft
from gtm.gmail import gmail_service
from gtm.replies import run_replies
from gtm.select import run_select
from gtm.send import allowance, send_tick, sending_days
from gtm.signals import fetch_evidence, run_signals
from gtm.scrape import DEFAULT_QUERIES, new_batch, scrape_city


def cmd_scrape(a: argparse.Namespace) -> None:
    budget.require("apify", a.max_usd)  # before new_batch: a blocked scrape leaves no empty batch
    queries = a.query or DEFAULT_QUERIES
    est = a.max_places * len(queries) * 0.005
    print(f"Scraping {a.city}, {a.state}: {queries}; up to ~${est:.2f} (hard cap ${a.max_usd:.2f}, listed price $0.005/place)")
    db = get_db()
    batch = new_batch(db, a.city, a.state, queries)
    new, known = scrape_city(db, lambda inp: run_places(inp, a.max_usd), a.city, a.state, queries, batch, a.max_places)
    print(f"batch {batch}: {new} new leads, {known} already known")


def cmd_walk(a: argparse.Namespace) -> None:
    from gtm.coverage import run_walk
    from gtm.settings_store import setting

    if setting("scrape_provider") == "serper":
        from gtm.serper_maps import run_serper

        print(run_walk(get_db(), run_serper, a.tiles or setting("walk_tiles_per_run"), provider="serper"))
        return
    print(run_walk(get_db(), lambda inp: run_places(inp, MIN_CAP), a.tiles or setting("walk_tiles_per_run")))


def _sheet_id(a: argparse.Namespace | None = None) -> str:
    from gtm.settings_store import setting

    if over := getattr(a, "sheet_id", None):  # rehearsal on a copy: never saved
        print(f"sheet {over[:6]}... (--sheet-id override, not saved)")
        return over
    sid = setting("sheet_id")
    if not sid:
        sys.exit("sheet_id setting is empty: set it to the leads sheet id first")
    return sid


def cmd_import_sheet(a: argparse.Namespace) -> None:
    import gtm.sheet_import as si
    from gtm.sheet import sheets_service

    sid, db = _sheet_id(a), get_db()
    try:
        si.run_import_sheet(db, sheets_service(), sid, confirm=a.confirm, tab=a.tab)
    except ValueError as e:
        sys.exit(str(e))


def cmd_verify_sheet(a: argparse.Namespace) -> None:
    from gtm.buyer import is_decision_maker
    from gtm.select import _blocklists, blocked_reason
    from gtm.sheet_verify import run_verify_sheet

    db = get_db()
    q = (db.table("leads").select("id,domain,owner_name,owner_title,owner_email").eq("batch_id", a.batch).eq("status", "cleaned").eq("email_source", "sheet")
         .eq("email_verified", False).not_.is_("owner_email", "null"))
    sup, sent = _blocklists(db)
    n = sum(1 for r in (q.limit(a.limit) if a.limit else q).execute().data  # blocked and ownerless leads cost nothing
            if not blocked_reason(r, sup, sent) and (r.get("owner_name") or "").strip() and is_decision_maker(r.get("owner_title")))
    print(f"verify-sheet: 0.5 x {n} = {0.5 * n:g} Hunter credits (bucket hunter_import)")
    if not a.confirm:
        print("dry run: rerun with --confirm to spend them")  # print, not exit: a worker preview must end `done` (Plan 8)
        return
    print(run_verify_sheet(db, HunterPool(get_settings().hunter_keys, batch_id=a.batch), a.batch, a.limit))


def cmd_sheet_queue(a: argparse.Namespace) -> None:
    from gtm.settings_store import setting
    from gtm.sheet import sheets_service
    from gtm.sheet_queue import run_queue

    sid, db = _sheet_id(a), get_db()
    print(run_queue(db, sheets_service(), HunterPool(get_settings().hunter_keys), sid, setting("sheet_queue_size"), confirm=a.confirm))


def cmd_sheet_paint(a: argparse.Namespace) -> None:
    from gtm.settings_store import setting
    from gtm.sheet import sheets_service
    from gtm.sheet_paint import run_paint

    sid, db = _sheet_id(a), get_db()
    if not setting("sheet_writeback_on"):
        sys.exit("sheet_writeback_on is off: turn it on before sheet-paint")
    print(run_paint(db, sheets_service(), sid, confirm=a.confirm))


def cmd_sheet_format(a: argparse.Namespace) -> None:
    from gtm.sheet import sheets_service
    from gtm.sheet_format import Blocked, run_format

    try:
        run_format(sheets_service(), _sheet_id(a), confirm=a.confirm, tab=a.tab, merge_only=a.merge_only, no_merge=a.no_merge)
    except Blocked:
        sys.exit(1)  # every BLOCKED line and "Nothing was written." are already printed
    except ValueError as e:
        sys.exit(str(e))


def cmd_recontact(a: argparse.Namespace) -> None:
    from gtm.recontact_pass import run_recontact

    pool = HunterPool(get_settings().hunter_keys) if a.confirm else None  # a dry run reads only and never builds the pool
    try:
        run_recontact(get_db(), pool, a.limit, a.confirm, date.today(), only_source_ref=a.only_source_ref)  # prints its own counts; refuses --confirm without recontact_on, --limit or allowance
    except ValueError as e:
        sys.exit(str(e))


def cmd_release_early(a: argparse.Namespace) -> None:
    from gtm.recontact_pass import release_early

    release_early(get_db(), a.source_ref, a.confirm, date.today())  # prints its own counts


def cmd_backfill_contacts(a: argparse.Namespace) -> None:
    from pathlib import Path

    from gtm import contact_backfill as cb

    try:
        text = Path(a.file).read_text(encoding="utf-8-sig")  # a Notion export starts with a BOM
    except (OSError, UnicodeDecodeError) as e:
        sys.exit(f"cannot read {a.file}: {getattr(e, 'strerror', None) or type(e).__name__}")
    sid = _sheet_id(a) if a.sheet else None  # --sheet reads the sheet_id setting, never writes it
    db = get_db()
    rows, skipped = cb.plan_backfill(db, text, sid)
    counts = cb.run_backfill(db, rows, a.confirm, skipped=skipped)
    totals = {k: v for k, v in counts.items() if ":" not in k}
    print(f"backfill-contacts {'applied' if a.confirm else 'dry run'}: {totals}")  # counts only: no address, name or company is ever printed
    for group in ("outcome", "week", "skipped"):
        if lines := sorted((k, v) for k, v in counts.items() if k.startswith(f"{group}:")):  # week keys are ISO dates, so they sort oldest first
            print(f"{group}:\n" + "\n".join(f"  {k.partition(':')[2]} {v}" for k, v in lines))
    if not a.confirm:
        print("dry run: nothing written (use --confirm)")


def cmd_seed_coverage(a: argparse.Namespace) -> None:
    from gtm.coverage import load_metros, seed_coverage

    print(f"{seed_coverage(get_db(), load_metros())} tiles inserted")


def cmd_clean(a: argparse.Namespace) -> None:
    print(run_clean(get_db(), a.batch))


def cmd_enrich(a: argparse.Namespace) -> None:
    pool = HunterPool(get_settings().hunter_keys, batch_id=a.batch)
    available = {
        "site": site_owner_finder(pool),  # free scrape for a name, then Hunter Email Finder
        "search": search_owner_finder(pool, serper_search, complete_json),  # "owner of <domain>" search, then Hunter Email Finder
        "research": research_owner_finder(pool, serper_search, fetch_with_fallback, gemini_step, budget=a.research_budget),  # LLM web-research loop for a named owner, code-validated, then Hunter Email Finder
        "prospeo": prospeo_finder(ProspeoClient(get_settings().prospeo_api_key, batch_id=a.batch)),  # verified email for a named owner; pays only on a find
        "harvest": harvest_finder(HarvestClient(get_settings().harvest_api_key, a.harvest_budget, batch_id=a.batch), serper_search),  # LinkedIn lookup of a named owner
        "hunter": hunter_domain_finder(pool),  # Hunter Domain Search
    }
    finders = [available[n] for n in a.finders.split(",")]
    print(run_enrich(get_db(), finders, a.batch, a.limit, a.retry_no_buyer, a.named_only))


def cmd_signals(a: argparse.Namespace) -> None:
    age = a.max_age_days or get_settings().signal_max_age_days
    if not age:
        sys.exit("No signal recency window is set. MedSpa/ does not define one: set SIGNAL_MAX_AGE_DAYS in .env or pass --max-age-days.")
    print(run_signals(get_db(), complete_json, fetch_evidence, a.batch, date.today(), age))


def cmd_recover_zb(a: argparse.Namespace) -> None:
    from gtm.recover import run_recover
    from gtm.zerobounce import zb_check

    print(run_recover(get_db(), zb_check, a.limit, a.confirm))


def cmd_select(a: argparse.Namespace) -> None:
    db = get_db()
    print(f"selected {run_select(db, complete_json, a.batch)} leads")
    print(f"numbered {assign_batches(db)} leads into batches of {BATCH_SIZE}")


def cmd_draft(a: argparse.Namespace) -> None:
    db = get_db()
    only = {m["id"] for m in db.table("mailboxes").select("id,address").in_("address", a.mailbox).execute().data} if a.mailbox else None
    print(f"drafted {run_draft(db, a.batch, date.today(), only, batch_no=a.batch_no)} Touch 1 drafts stored (nothing sent)")


def cmd_followups(a: argparse.Namespace) -> None:
    db = get_db()
    try:
        run_replies(db, gmail_service, complete_reply_json)  # a lead who already said stop gets no follow-up draft
    except Exception as e:  # ponytail: best effort. A Gmail quota 403 here used to kill the job before any draft; send_tick reads replies every 10 min anyway
        print(f"replies skipped: {e}", file=sys.stderr)
    print(f"drafted {run_followups(db, date.today())} follow-ups stored (nothing sent)")


def cmd_send(a: argparse.Namespace) -> None:
    from gtm.settings_store import setting
    db, s = get_db(), get_settings()
    if not a.confirm:
        for mb in db.table("mailboxes").select("*").execute().data:
            room = allowance(mb, sending_days(db, mb["id"], date.today()), setting("ramp_start", db) or s.ramp_start, s.ramp_step, min(s.daily_cap, mb["daily_cap"]))
            print(f"{mb['address']}: paused={mb['paused']} allowance today={room}")
        sys.exit("Dry run only. Sending is a separate, explicit action: add --confirm to schedule approved drafts in spaced 2-5 minute slots and send what is due.")
    print(send_tick(db, gmail_service, complete_reply_json, settings=s, force=True, anytime=a.anytime))  # same code as the worker's scheduler: replies first, then schedule spaced slots and send what is due


def cmd_import_history(a: argparse.Namespace) -> None:
    recs = [parse_line(l) for l in open(a.file) if l.strip()]
    print(f"read {len(recs)} history rows;", run_import(get_db(), recs), "suppression rows added")


def cmd_check_drafts(a: argparse.Namespace) -> None:
    print(f"re-checked {run_check_drafts(get_db())} edited drafts")


def cmd_redraft(a: argparse.Namespace) -> None:
    print(f"reset {run_redraft(get_db(), a.batch, date.today())} Touch 1 drafts to the fixed text")


def cmd_replies(a: argparse.Namespace) -> None:
    print(run_replies(get_db(), gmail_service, complete_reply_json))


def cmd_tz_backfill(a: argparse.Namespace) -> None:
    db = get_db()
    rows = fetch_all(lambda: db.table("leads").select("id,city,state").is_("tz", "null").order("id"))
    n = 0
    for r in rows:
        if tz := lead_tz(r["state"], r["city"]):
            db.table("leads").update({"tz": tz}).eq("id", r["id"]).execute()
            n += 1
    print(f"tz set on {n} of {len(rows)} leads")


def cmd_label_sent(a: argparse.Namespace) -> None:
    from gtm.label_sent import run_label_sent

    db = get_db()
    q = db.table("mailboxes").select("id,address")
    boxes = [m for m in (q.eq("address", a.mailbox) if a.mailbox else q).execute().data]
    if len(boxes) != 1:
        sys.exit("pass --mailbox ADDRESS (need exactly one mailbox, found %d)" % len(boxes))
    print(run_label_sent(db, gmail_service(boxes[0]["address"]), boxes[0]["id"], confirm=a.confirm))


def cmd_queue_links(a: argparse.Namespace) -> None:
    from gtm.queue_links import run_queue_links

    client = HarvestClient(get_settings().harvest_api_key, a.harvest_budget, flat_cost=0.004)
    print(run_queue_links(get_db(), serper_search, client, limit=a.limit, confirm=a.confirm))


def cmd_renumber_batch(a: argparse.Namespace) -> None:
    db = get_db()
    drafted = len(fetch_all(lambda: db.table("leads").select("id").eq("batch_no", a.from_no).eq("status", "drafted").order("id"))) if a.include_drafted else 0
    n = renumber(db, a.from_no, a.to_no, a.confirm, a.include_drafted)
    print(f"{n - drafted} selected and {drafted} drafted leads {'moved' if a.confirm else 'would move'} from batch {a.from_no} to {a.to_no}")


def cmd_mailbox(a: argparse.Namespace) -> None:
    if a.action == "unpause":
        get_db().table("mailboxes").update({"paused": False, "paused_reason": None, "ramp_from": date.today().isoformat()}).eq("address", a.address).execute()  # the ramp restarts at 20 and the bounce window forgets the spike
        print(f"mailbox {a.address} unpaused")
    else:
        cmd_mailbox_add(a)


def cmd_mailbox_add(a: argparse.Namespace) -> None:
    get_db().table("mailboxes").upsert({"address": a.address, "daily_cap": a.cap, "enabled_on": a.enabled_on or str(date.today())}, on_conflict="address").execute()
    print(f"mailbox {a.address} enabled from {a.enabled_on or date.today()}, cap {a.cap}/day")


def cmd_worker(a: argparse.Namespace) -> None:
    from gtm.worker import main as worker_main

    worker_main(a.poll)


def cmd_enqueue(a: argparse.Namespace) -> None:
    flags = a.flags[1:] if a.flags[:1] == ["--"] else a.flags
    print("queued job", enqueue(get_db(), a.kind, {"argv": flags}))


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="gtm")
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("scrape")
    s.add_argument("--city", required=True)
    s.add_argument("--state", required=True)
    s.add_argument("--query", action="append")
    s.add_argument("--max-places", type=int, default=40, help="per query")
    s.add_argument("--max-usd", type=float, default=MIN_CAP)
    s.set_defaults(fn=cmd_scrape)
    w = sub.add_parser("walk", help="scrape and clean the next uncovered tiles")
    w.add_argument("--tiles", type=int)
    w.set_defaults(fn=cmd_walk)
    sub.add_parser("seed-coverage").set_defaults(fn=cmd_seed_coverage)
    c = sub.add_parser("clean")
    c.add_argument("--batch", required=True)
    c.set_defaults(fn=cmd_clean)
    e = sub.add_parser("enrich")
    e.add_argument("--batch", required=True)
    e.add_argument("--limit", type=int, help="max leads this run (each can cost Hunter credits)")
    e.add_argument("--finders", default="site,search,research,prospeo", help="comma list, tried in order, cheapest first. hunter (Domain Search: 33 credits for 1 lead in the Houston run) and harvest (no emails found) are opt-in")
    e.add_argument("--harvest-budget", type=float, default=1.0, help="USD cap on HarvestAPI spend this run")
    e.add_argument("--research-budget", type=int, default=150, help="max Serper searches the research finder may spend this run")
    e.add_argument("--retry-no-buyer", action="store_true", help="also re-run leads already marked no_buyer (spends credits again)")
    e.add_argument("--named-only", action="store_true", help="with --retry-no-buyer: only leads whose owner name is already known (spends credits only on them)")
    e.set_defaults(fn=cmd_enrich)
    g = sub.add_parser("signals")
    g.add_argument("--batch", required=True)
    g.add_argument("--max-age-days", type=int)
    g.set_defaults(fn=cmd_signals)
    rz = sub.add_parser("recover-zb", help="ZeroBounce second opinion on named no_buyer leads whose email Hunter's rule rejected; valid ones become enriched (dry run unless --confirm; 1 ZeroBounce credit each)")
    rz.add_argument("--limit", type=int)
    rz.add_argument("--confirm", action="store_true")
    rz.set_defaults(fn=cmd_recover_zb)
    x = sub.add_parser("select")
    x.add_argument("--batch", required=True)
    x.set_defaults(fn=cmd_select)
    d = sub.add_parser("draft", help="Touch 1 drafts for selected AND approved leads")
    dg = d.add_mutually_exclusive_group(required=True)
    dg.add_argument("--batch")
    dg.add_argument("--batch-no", type=int, help="outreach batch number: approved selected leads across intake batches")
    d.add_argument("--mailbox", action="append", help="only assign these mailbox addresses (repeatable)")
    d.set_defaults(fn=cmd_draft)
    f = sub.add_parser("followups", help="Touch 2 (Day 3) and Touch 3 (Day 7) drafts that are due")
    f.set_defaults(fn=cmd_followups)
    m = sub.add_parser("mailbox")
    m.add_argument("action", choices=["add", "unpause"])
    m.add_argument("--address", required=True)
    m.add_argument("--cap", type=int, default=get_settings().daily_cap)
    m.add_argument("--enabled-on", help="YYYY-MM-DD; a new mailbox needs its own warm-up first")
    m.set_defaults(fn=cmd_mailbox)
    h = sub.add_parser("import-history", help="load Notion history lines (email|website|status|reply|DNC) into suppression")
    h.add_argument("file")
    h.set_defaults(fn=cmd_import_history)
    c = sub.add_parser("check-drafts", help="re-run the draft rules on drafts edited in the UI")
    c.set_defaults(fn=cmd_check_drafts)
    rd = sub.add_parser("redraft", help="reset a batch's unsent Touch 1 drafts to the fixed text of their arm")
    rd.add_argument("--batch", required=True)
    rd.set_defaults(fn=cmd_redraft)
    r = sub.add_parser("replies", help="read replies and bounces; stop sequences; honour opt-outs")
    r.set_defaults(fn=cmd_replies)
    x2 = sub.add_parser("send", help="send due drafts (dry run unless --confirm). With --confirm, approved drafts are sent now (within the allowance and the send window), not at a random time later")
    x2.add_argument("--confirm", action="store_true")
    x2.add_argument("--anytime", action="store_true", help="ignore the weekday/local-time window (for rehearsals)")
    x2.set_defaults(fn=cmd_send)
    w = sub.add_parser("worker", help="run queued jobs (poll the jobs table)")
    w.add_argument("--poll", type=int, default=15)
    w.set_defaults(fn=cmd_worker)
    q = sub.add_parser("enqueue", help="queue a pass as a job: enqueue <kind> -- <pass flags>")
    q.add_argument("kind")
    q.add_argument("flags", nargs=argparse.REMAINDER)
    q.set_defaults(fn=cmd_enqueue)
    si = sub.add_parser("import-sheet", help="import the leads sheet tabs (dry run unless --confirm)")
    si.add_argument("--confirm", action="store_true")
    si.add_argument("--tab", help="only this tab")
    si.add_argument("--sheet-id", help="use this sheet instead of the sheet_id setting (a copy to rehearse on; not saved)")
    si.set_defaults(fn=cmd_import_sheet)
    sv = sub.add_parser("verify-sheet", help="Hunter-verify sheet emails of a batch (0.5 credit each; needs --confirm)")
    sv.add_argument("--batch", required=True)
    sv.add_argument("--confirm", action="store_true")
    sv.add_argument("--limit", type=int)
    sv.set_defaults(fn=cmd_verify_sheet)
    sq = sub.add_parser("sheet-queue", help="refresh the Queue tab (dry run unless --confirm)")
    sq.add_argument("--confirm", action="store_true")
    sq.add_argument("--sheet-id", help="use this sheet instead of the sheet_id setting (a copy to rehearse on; not saved)")
    sq.set_defaults(fn=cmd_sheet_queue)
    sp = sub.add_parser("sheet-paint", help="paint sheet row colours from lead status (dry run unless --confirm)")
    sp.add_argument("--confirm", action="store_true")
    sp.add_argument("--sheet-id", help="use this sheet instead of the sheet_id setting (a copy to rehearse on; not saved)")
    sp.set_defaults(fn=cmd_sheet_paint)
    sf = sub.add_parser("sheet-format", help="normalise sheet colours, headers, conditional formats (dry run unless --confirm)")
    sf.add_argument("--confirm", action="store_true")
    sf.add_argument("--tab", help="only this tab")
    sf.add_argument("--sheet-id", help="use this sheet instead of the sheet_id setting (a copy to rehearse on; not saved)")
    ex = sf.add_mutually_exclusive_group()
    ex.add_argument("--merge-only", action="store_true", help="only step F (merge blocks), then stop")
    ex.add_argument("--no-merge", action="store_true", help="skip step F; format the tab as it is")
    sf.set_defaults(fn=cmd_sheet_format)
    rb = sub.add_parser("renumber-batch", help="move selected leads from batch N to M (dry run unless --confirm)")
    rb.add_argument("--from", dest="from_no", type=int, required=True)
    rb.add_argument("--to", dest="to_no", type=int, required=True)
    rb.add_argument("--include-drafted", action="store_true", help="also move drafted leads (default: selected only)")
    rb.add_argument("--confirm", action="store_true")
    rb.set_defaults(fn=cmd_renumber_batch)
    ls = sub.add_parser("label-sent", help='label already-sent threads "Cold Email" (dry run unless --confirm)')
    ls.add_argument("--mailbox", help="mailbox ADDRESS; defaults to the only mailbox when exactly one exists")
    ls.add_argument("--confirm", action="store_true")
    ls.set_defaults(fn=cmd_label_sent)
    ql = sub.add_parser("queue-links", help="find and confirm owner LinkedIn profiles for waiting Queue leads (dry run unless --confirm)")
    ql.add_argument("--limit", type=int)
    ql.add_argument("--harvest-budget", type=float, default=1.50, help="USD cap on HarvestAPI spend this run")
    ql.add_argument("--confirm", action="store_true")
    ql.set_defaults(fn=cmd_queue_links)
    t = sub.add_parser("tz-backfill", help="set tz on leads that have none (free)")
    t.set_defaults(fn=cmd_tz_backfill)
    rc = sub.add_parser("recontact", help="re-verify and re-enter released past contacts as new leads (dry run unless --confirm; Apply needs --limit)")
    rc.add_argument("--limit", type=int, help="max new leads this run (required with --confirm)")
    rc.add_argument("--only-source-ref", help="only ledger rows with this contact_history.source_ref (e.g. Batch03)")
    rc.add_argument("--confirm", action="store_true")
    rc.set_defaults(fn=cmd_recontact)
    re_ = sub.add_parser("release-early", help="list the clear, non-role ledger rows of one source_ref in recontact_early_release (dry run unless --confirm)")
    re_.add_argument("--source-ref", required=True, help="contact_history.source_ref, e.g. Batch03")
    re_.add_argument("--confirm", action="store_true")
    re_.set_defaults(fn=cmd_release_early)
    bc = sub.add_parser("backfill-contacts", help="load the Notion tracker CSV (and with --sheet the green sheet rows) into contact_history (dry run unless --confirm)")
    bc.add_argument("file", help="Notion CSV export")
    bc.add_argument("--sheet", action="store_true", help="also read the sheet_id setting's sheet for green rows (read only)")
    bc.add_argument("--confirm", action="store_true")
    bc.set_defaults(fn=cmd_backfill_contacts)
    return p


def main(argv: list[str] | None = None) -> None:
    a = build_parser().parse_args(argv)
    try:
        a.fn(a)
    except BudgetExceeded as e:
        sys.exit(f"budget cap reached: {e}")


if __name__ == "__main__":
    main()
