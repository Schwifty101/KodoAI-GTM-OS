# HANDOFF: KodoAI GTM OS (updated 2026-12-03)

Notes dated before 2026-11-29 are history and section 0 wins.

Read section 0, then `CLAUDE.md`. Section 0 is the current state and is enough to continue. Sections 1-11 are reference (written 2026-11-11, patched 2026-11-14). Anything not checked is marked **unverified**.

## 0. Where things stand (2026-11-29)

### (0) 2026-12-03: Queue LinkedIn links, caps, no Apify page fallback
- `queue-links [--limit N] [--harvest-budget 1.50] [--confirm]` (`gtm/queue_links.py`): Serper finds the owner's LinkedIn URL, Harvest confirms name and company (flat $0.004 per profile, 8 threads), saved to `leads.owner_linkedin`, shown in Queue column D. First run: 61 of 232 waiting leads have a link; the rest keep the people-search link. Skips a lead on a network error and stops cleanly at a budget cap.
- `cap_harvest_usd_day` raised to 1.5 and `cap_serper_queries_day` to 1500 by the owner (2026-12-02). Autopilot resumed 2026-12-02 (limit $15, clock restarted twice).
- `fetch_with_fallback` (`gtm/sitescrape.py`) now tries Serper's scrape only. The Apify `crawl_page` step is gone (owner decision 2026-12-03: it handled about 10% of blocked pages, touched 48 leads of which 6 progressed, cost about $14 a month at 840 leads). `apify.crawl_page` is now unused.
- Cost plan agreed in chat 2026-12-03: buy Hunter Starter ($49 a month) and one Apify $20 plan on one key; Serper $50 packs as needed; skip Harvest, Prospeo paid, Icypeas, Anymail, ContactOut.

### (1) 2026-12-01: morning window and Cold Email label

- Sends are placed Mon-Fri 7:00-11:00 in each lead's local time (null tz = America/Chicago), spaced 2 to 5 minutes apart per mailbox (replaces the uniform random time between 9:00 and 16:00). The Send page text and the "Mon-Fri 7-11 window" setting label are updated; the send_anytime rehearsal setting is unchanged.
- Every sent thread gets the Gmail label "Cold Email" after the send (best effort: a label failure never changes a touch from `sent` and never blocks sending). New CLI `label-sent [--confirm]` labels earlier sends (dry run by default, idempotent).
- Owner steps, in order (spec `docs/superpowers/specs/2026-12-01-cold-email-label-and-morning-send-design.md`, section "Owner steps after build"):
  1. Sign in to Gmail again on the Mac so the token gets `gmail.modify`: move or delete `.secrets/token_soban@kodoai.xyz.json`, then run any Gmail command (for example `uv run python -m gtm.cli send`, a dry run) and finish the browser sign-in. The old token still works, so without this step the browser never opens.
  2. Upload the new token to Secret Manager (`gmail-token`) and restart the worker.
  3. Run `label-sent` (dry run, then `--confirm`) for the 7 sent emails.
  4. Deploy to the VM when the queue is idle (a deploy cancels a running job).

### (a) Status (2026-11-29; this block wins over the dated notes below)

> **Merged, pushed and deployed on 2026-12-01.** `main` is at 904bbdd and the VM runs it (checked on the VM: `opener_for` is there, `draft_touch1` and the old prompt file are gone). The old warnings no longer apply: editing drafts, Reset, Write drafts and autopilot Resume are safe again. Migration 0020 (dropped the unused `batches.draft_instruction`) is applied.

| Area | Status |
|---|---|
| Plans 1-5 (settings, budget caps, jobs queue, cloud worker, scrape and batches, drafts and sending, sheet import) | BUILT, merged, deployed on the VM |
| Plan 6 metrics, Home, Replies | BUILT and live (migration 0017 applied); `/` Home, `/metrics`, `/replies`; Metrics also shows "Earlier batches (before the OS)" from the ledger |
| Plan 7 `os_status` column and daily paint | BUILT, deployed |
| Plan 8 UI run-now (Preview/Apply, guard, draft per batch) | BUILT, deployed |
| Plan 9 recontact policy | BUILT, deployed with `recontact_on` OFF. Migration 0018 applied; backfill applied 2026-11-28: 234 ledger rows (215 no_reply, 11 do_not_contact, 6 bounce, 1 replied, 1 auto_reply); `suppression` untouched (522 rows) |
| Autopilot, yield-aware walk, Serper key fallback, unique open-job index (migration 0016) | BUILT, deployed. Autopilot is ON but idle at `paused: out of credits` (all 4 Hunter free keys spent; resets next month; set the limit before pressing Resume, default form value is $2, stored $15) |
| UI redesign (2026-11-28) | BUILT, pushed: design system, display settings, all 11 pages. Spec `docs/superpowers/specs/2026-11-28-ui-usability-design.md` |
| First real send | NOT DONE. `sending_on` OFF. 75 selected leads await the owner's approval on `/review` (63 Batch 03, 12 Batch 04); the replace script was RUN on 2026-11-30 at the owner's request (4 old drafts replaced and back to `drafted`, unapproved; 1 capacity draft cancelled and its lead back in the selected pool), and Batch 03 was drafted on the Mac with the new text the same day (62 new drafts plus the 4 replaced; 2 capacity leads skipped; 38 story and 28 builder; all with no check problems). The owner now reviews on `/drafts` and approves. The 2 skipped capacity leads have no `reject_reason` yet (drafted before that fix); the next `draft --batch-no 3` marks them `no_touch1_text`, so `/drafts` lists them under Skipped |
| Email copy and angle strategy | DECIDED 2026-11-30 and BUILT, MERGED to main, pushed and DEPLOYED 2026-12-01. Touch 1 is fixed text with two openers (`story`, `builder`) tagged in `touches.opener`; Touch 2 and 3 are fixed text; no named clients; Metrics "By opener" (follows the batch filter of the Angles table); early re-contact of Batch 03 (`release-early`, `recontact --only-source-ref`); one-off `scripts/replace_old_touch1.py`. Migration 0019 (`touches.opener`) is applied (owner's yes 2026-11-30) and the deployed worker uses it. Migration 0020 (dropped the unused `batches.draft_instruction`) is applied too. Spec `docs/superpowers/specs/2026-11-29-touch1-rewrite-design.md`, plan `docs/superpowers/plans/2026-11-30-touch1-rewrite.md`, summary `docs/NEXT-email-strategy.md` |

Plans: `docs/superpowers/plans/` (roadmap `2026-11-12-gtm-os-roadmap.md`; Plans 6-9 and the UI spec are dated 2026-11-24 to 2026-11-28). Design: `docs/superpowers/specs/2026-11-12-gtm-os-operating-layer-design.md`.

Applying a migration: psql through the Tokyo pooler, see the memory note and section (c). Each migration needs the owner's explicit yes.

### (b) What runs where

| Piece | Where |
|---|---|
| UI | Local: `cd web && npm run dev`; login = email link to the operator address. Pages and commands: see CLAUDE.md, Commands |
| Worker | GCP VM `gtm-worker` (us-west1-b), under systemd, runs deployed HEAD (check `git log` and `systemctl status gtm-worker`), Python 3.14.10 |
| Deploy | `bash deploy/deploy.sh gtm-worker us-west1-b`, ONLY when the queue is idle: a deploy cancels a running job |
| Runbook | `docs/runbooks/cloud-runner.md` (includes Plan 3b manual browser checks) |

### (c) Infrastructure

| Item | Fact |
|---|---|
| Supabase | Project KodoAI-GTM-OS, id `alvxsbnfthvaiquhytig`, Tokyo. Migrations 0001-0020 all applied (0020 dropped the unused `batches.draft_instruction` on 2026-12-01) (0019 touches.opener, 0016 jobs_open_unique, 0017 metrics events, 0018 contact_history; applied with psql via the Tokyo pooler `aws-0-ap-northeast-1.pooler.supabase.com:5432`, user `postgres.alvxsbnfthvaiquhytig`, password `SUPABASE_DB_PASSWORD`; earlier ones were (0013 Plan 4 draft/send columns, 0014 `mailboxes.allowance_today`/`allowance_date`, 0015 Plan 5 `sheet_rows` table and `leads.owner_linkedin`): 0009 job heartbeat, 0010 `coverage` + `leads.batch_no` + `leads.tz`, 0011 `claim_job(include_test)` (a live worker never claims test-marked jobs), 0012 `batch_no_spend` view |
| Google accounts (owner-confirmed 2026-11-14) | Workspace admin `soban@sobanahmad.dev` (primary domain `sobanahmad.dev`, secondary `kodoai.xyz`, paid plan). Sending mailbox `soban@kodoai.xyz`: owns GCP project `kodoai-gtm-os` (number 343452321933), which holds only the Gmail API Desktop OAuth client (consent screen Internal; the client file and token live in git-ignored `.secrets/`). Personal `sobanahmad2003@gmail.com`: the `gcloud` login and owner of `gen-lang-client-0603350481` (Vertex Gemini and the Google credit). Two projects, two jobs; the OS never logs into `sobanahmad.dev` |
| GCP | Project `gen-lang-client-0603350481`, full pay-as-you-go account (upgraded before 2027-02-09, nothing is deleted). Budget alert "GTM OS monthly" $20 USD at 50/90/100 percent (warns, does not cap). `allow_paid_gemini` (off by default) is the only Gemini spend guard |
| GCP APIs enabled | compute, secretmanager, cloudbilling, apikeys, billingbudgets, geocoding-backend (plus pre-existing iap) |
| Secrets | 15 in Secret Manager. A Geocoding-only API key (id `fcae7e6c-cd9b-47f6-a984-f8f59201220c`) is in git-ignored `.env` as `GOOGLE_MAPS_API_KEY`, NOT in Secret Manager |
| gcloud | 593 installed on the Mac, logged in as the owner account |
| VM cost | External IPv4 about $3.65/month; VM itself free tier |

### (d) Data and money (snapshot as of 2026-11-29)

| Item | State |
|---|---|
| Coverage | 1,285 tiles, 201 metros; 48 tiles scraped, 6 failed (retry on `/scrape`); Texas-first yield order is on |
| Leads | 985 in all: 86 ready to draft (owner found), 75 selected awaiting approval, 5 drafted, about 860 not usable (no owner, not a fit, suppressed) |
| Batches of 100 | Batch 03: 100 numbered (32 counted from Notion outside the OS, 68 OS), 5 drafted, 0 sent. Batch 04: 12 numbered. Notion Batches 01-03 history is in `contact_history` and on Metrics |
| Spend | Month to date about $12 (Apify $12.10, Gemini $13.31 all-time recorded); caps restored: Apify $2/day, Serper 700/day, Gemini $5/day |
| Credits | Hunter free keys all spent (resets next month). Serper key 1 spent, key 2 about 825 credits. Paid Gemini is OFF. Google credit about $285 of $298 left, ends 2027-02-09 |
| Walk schedule | `walk_schedule_enabled` OFF; autopilot runs the walk when on |

> The notes from here to section (e) are dated history. The status block (a) and the data block (d) above win over them.

### (h) Plan 5 live state (2026-11-23; counts from the owner's session, NOT re-queried after 2026-11-23 14:31 UTC)

| Item | State |
|---|---|
| The sheet | Google Sheet "MedSpa", owner `soban@kodoai.xyz`; id saved in the Settings key `sheet_id` (never in the repo). The OS reads and writes it through the Gmail OAuth client with a separate token `.secrets/token_sheets.json` (git-ignored). Standard for the sheet: `docs/SHEET-GUIDELINES.md` |
| Sheet cleanup, 2026-11-18 (`sheet-format`, verified) | Utah's two stacked blocks merged into ONE table (header A-T, 44 data rows); every tab: marks widened to the full row (90 green = sent, 26 red = dropped), the Newyork conditional-format rule deleted (it hid the real marks), headers one style, Tables converted to plain ranges by the owner. Way back: the owner's named version "pre sheet-format" in the sheet's version history, the xlsx backup `~/Downloads/MedSpa.xlsx`, local snapshots in `.secrets/sheet_*_snapshot_*.json` |
| Import, 2026-11-18 (`import-sheet --confirm`) | Batch `Sheet import 2026-11-18` id `d42122b1-fc46-4518-8bfe-ac9af06e6f18`: 88 suppression rows (43 `sheet-sent`, 45 `sheet-dropped`), 201 NEW `scraped` leads for ALL uncoloured rows with or without an email (Texas 74, Newyork 126, Utah 1), 332 `sheet_rows` tracking rows. The owner's Notion history (Batch01-03, 218 emails) was already 100 percent in `suppression` |
| Pipeline on that batch | `clean` (strict, owner decision): 105 kept, 96 rejected (78 category, 12 no_website, 6 day_spa) + 3 rejected by hand (a training school, a float spa, an IV-therapy clinic). `verify-sheet` spent 10.5 credits: 14 verified, 7 no_buyer, 12 skipped (contact not a decision-maker). `enrich` added about 13 verified (all via `site+hunter` / `search+hunter`). `signals` 15 signalled (all relevance-led, 0 signal-led), `select` picked 10 (`batch_no` 1, awaiting the owner's approval on `/review`; nothing drafted). Last known statuses: rejected 99, no_buyer 74 (43 named with no email, 14 unnamed), enriched 12 (waiting for `signals`), selected 10, signalled 2 (no handoff), cleaned 4 |
| Hunter | Rule is now `valid` AND score >= 75 (owner 2026-11-23, was 80; `accept_all` still fails). Four free keys: on 2026-11-18 key1 0, key2 about 34, key3 32, key4 50 credits left (about 116 total after the enrich runs; re-check with the free `GET /v2/account` before big runs). `import_hunter_allowance_credits` = 25 (10.5 spent). Hunter Email Finder on the full names already saved from the sheet found NOTHING (8 of 8 in a direct test; no lead has source `saved+hunter`), so the low enrich yield is Hunter lacking data for these small clinics, not a code bug. The `saved` finder is on branch `worktree-agent-ac9ed7ba3835b3420` (`bcee407`), NOT merged, recommended to discard. A full tally on the 43 named leads was still running on 2026-11-23 |
| Caps | `cap_serper_queries_day` raised to 1200 temporarily (default 700; set it back). Serper all-time use 1,195 credits on 2026-11-18, balance not visible from here. The "paid page fetch fallback" is on and spends Apify (about $0.67 in 3 hours of enrich); Apify free credit ends 2026-11-24 |
| Queue and write-back | The owner turned `sheet_queue_on` on, but the VM still runs pre-Plan-5 code, so NOTHING runs until a deploy (gates: store the Sheets token as Secret Manager secret `sheets-token`, queue idle, owner's yes). `sheet_writeback_on` is off |
| Known issues | (1) Status `signalled` means "the signals pass ran", `select` is the real gate (no handoff = not selected): proposed fix is to keep such a lead visibly not selected with a stored reason, not built. (2) `enrich` does not check suppression (`verify-sheet` now marks blocked leads `suppressed`). (3) `clean` ICP is strict: Google category exactly "Medical spa" or a name with med spa / medical spa / aesthetic; the word list for schools lacks "education". (4) Long runs on the owner's Mac were interrupted by network drops (ConnectError, ReadTimeout, SSL EOF); re-running is safe, leads already processed are saved. (5) The owner's sheet marks are read from the colour the owner typed (`userEnteredFormat`), never from conditional formats |

### (h2) 2026-11-24 session
Plan 5 deployed to the VM (`sheets-token` secret created); first paint (132 rows) and first queue write (5 rows) done; `sheet_queue_on` ON, `sheet_writeback_on` ON. Plan 7 (`os_status` column, sort-safe row lookup by key, daily `paint_tick`) merged, deployed, written to the real sheet (287 cells, Texas and Newyork; Utah's 44 rows are orphaned in `sheet_rows`, so no column there yet). `education` added to school words; Serper cap back to 700; DRIPBaR rejected; `signalled` leads now show "not selected: reason" on /leads. Plan 8 (UI run-now, Preview/Apply) spec and plan written, not built, to be re-keyed on the batch of 100. Batch numbering: Notion Batch03 holds 32 leads (30 sent, 2 bounced) and is open; the OS must seed Batch03 with 32, renumber the 28 selected leads (batch_no 1) to 3, and then open Batch04; autopilot plan (keep the current batch filling, pause at gates) not written. 5 sample drafts (approved by the owner for testing) exist in batch d42122b1.

### (h3) Autopilot (built 2026-11-24, NOT deployed, NOT started)
Design `docs/superpowers/specs/2026-11-24-autopilot-design.md`, plan `docs/superpowers/plans/2026-11-24-autopilot.md`. Merged on local main (settings keys, `batch_base`, `BudgetExceeded.kind`, `renumber-batch`, `gtm/autopilot.py`, worker tick, `/batches` card). Owner gates left: real `renumber-batch --from 1 --to 3` (28 selected leads; dry run first), VM deploy (queue idle), first Start with a small limit, Apify credit. Real state on 2026-11-24: Batch03 fill 32 + 0; 23 selected leads unapproved; a pending `signals` for batch d441a2fd (12 enriched, 1 signalled).

### (h4) 2026-11-25 session
Autopilot started on the VM (limit $5, Serper cap temporarily 1200: REVERT to 700 after the run). First run: 207 new leads from 3 tiles, 5 enriched from the first tile (about 2.3 enriched per dollar). Batch03: 32 base + 37 numbered (28 renumbered 1 to 3, plus 9). Apify daily cap ($2) and Serper cap pause it until midnight UTC. Built on local main, NOT deployed: yield-aware walk (settings `walk_yield_order`, `clean_category_strict`, `tile_scores`, `state_code`, `scripts/yield_report.py`) and the email-finder pilot harness (`scripts/email_pilot.py`, awaiting the owner's Icypeas and Anymail keys). Research on alternatives to Hunter: Icypeas ($19/mo, 50 free credits), Anymail Finder ($29/mo, 7-day trial), pattern guess plus BounceBan; no independent local-clinic benchmark exists, so the 20-lead pilot decides.

**Gmail thread link (verified 2026-11-28):** `https://mail.google.com/mail/?authuser=<mailbox address>#all/<API thread id>` opens the thread for the owner (checked with a real thread in the sending mailbox). Caps restored (Serper 700, Apify $2); recontact stays off.

**UI redesign (2026-11-28):** all 11 pages rebuilt on a shared design system (see CLAUDE.md and the spec). Leads has Ready to draft / All leads / Rejected tabs (since 2026-12-01 rejected leads are hidden from All leads and shown on Rejected; nothing is deleted) and a side drawer; Review is cards by batch; Drafts and Send are batch-first; Batches shows state lines (Filling, Full waiting for approval, Drafting, Sending, Done) and Runs numbered Run 1.. by created order (display only); Scraping, Metrics and Home have charts; Settings has one section per job type (no dropdown). Reviewed in a logged-in browser at 100 percent and at text size 20 with roomy spacing.

**2026-11-28:** Plans 6 and 9 are BUILT, merged, pushed and deployed (7c95388). Migrations 0017 (metrics events) and 0018 (contact_history) are applied. The Notion/sheet backfill is applied: 234 ledger rows (215 no_reply, 11 do_not_contact, 6 bounce, 1 replied, 1 auto_reply), suppression untouched (522 rows). `recontact_on` is OFF and stays off until the email strategy, opt-out line and postal address are decided; `recontact` Apply also needs a Hunter allowance (default 0). Hunter free credits are spent (reset expected next month): autopilot is on but paused `out of credits` until Resume. Older entries below say Plans 6/9 are specced: superseded.

**2026-11-26:** Plans 6 and 9 are specced, not built (Plan 6 migration 0017, Plan 9 migration 0018; Plan 9 uses a 60-day window and placeholder dates for sheet-sent rows, spec section 12). /dashboard and /batches are keyed on outreach batches of 100 (OS batches only). Migrations reach the database with psql through the Tokyo pooler: host `aws-0-ap-northeast-1.pooler.supabase.com`, port 5432, user `postgres.alvxsbnfthvaiquhytig`, password `SUPABASE_DB_PASSWORD` from `.env` (the direct `db.<ref>.supabase.co` host does not resolve here); run the file with `psql -v ON_ERROR_STOP=1 -f`. Serper has a second key (`SERP_API_KEY_2`, also a VM secret): `gtm/search.py serper_post` falls back when one answers "no credits".

**2026-11-26 (Plan 6 code built):** pages Home, Metrics, Replies and the Leads activity panel are written; migration `0017` is not applied and nothing was run against the real database. Owner's next steps: apply `0017` (psql through the Tokyo pooler, as in the line above), pause autopilot, run `uv run pytest tests/test_metrics_events.py -q`, then `web/scripts/verify_metrics.mts` and `verify.mts` (same node invocation as in CLAUDE.md), then the browser run of Home, Metrics, Replies and the Leads panel.

**Later 2026-11-25:** yield walk pushed and deployed; autopilot resumed (limit $15, started 2026-11-25 after deploy; Serper cap still 1200, Apify cap 1000: restore 700 and $2 when the owner says). Icypeas pilot: 0 of 20 found, 0 credits (Hunter 0 of 8 earlier), so no paid finder; Anymail skipped (needs a card); keep the ContactOut Queue tab. Plan 8 built on local main, NOT pushed or deployed: `web/lib/runnow.ts`, `web/components/PreviewApply.tsx`, `enqueuePreview`/`enqueueApply`/`enqueueGuarded` (Apply needs a done preview, same argv, under 24 h), Settings Sheet block, /batches outreach cards and intake row, /drafts "Draft an outreach batch" (`draft --batch-no N`), /send "Draft follow-ups". `verify-sheet` dry run now returns (was `sys.exit`, which made previews fail). Still to do: Task 7 browser check (needs owner login), run `verify.mts` and `verify_batches.mts` only when autopilot is paused (their TEST leads use batch_no 9998/9999, which the live autopilot would treat as the current batch), (DONE 2026-11-26: the verify scripts passed with autopilot paused; migration 0016 `jobs_open_unique`, a unique index on queued/running jobs by kind and argv, is applied and closes the cross-tab double-enqueue race.)

### (e) OWNER DECISION 2026-11-14: data sources

Default scrape provider Apify; Serper Maps is the fallback only (owner 2026-11-14). `scrape_provider` stays `apify`. Google Places API data will NOT be stored (policy allows only place_id and lat/lng for 30 days; ban risk). `gtm/places.py` (Places API provider, 13 tests) is PARKED and unused. Terms findings: `docs/spikes/google_maps_terms.md`.

- Serper /maps (cheaper pilot next): `docs/spikes/maps_sources.md`
- OSM Overpass (free storable supplement): `docs/spikes/osm_probe.md`
- Geoapify: `docs/spikes/geoapify.md`
- Overture Maps: `docs/spikes/overture_probe.md`

Pilot plan and gates: `docs/NEXT-source-pilot.md`.

### (f) Google lat/lng cache: delete by 2026-12-14

`docs/spikes/tile_verification.csv` and `docs/spikes/tile_verification.csv.cache.json` hold Google lat/lng, cacheable 30 days only. Delete both by 2026-12-14. Never commit them (`*.csv` is git-ignored; the cache JSON is listed in `.gitignore`). Results summary stays in `tile_verification.md` (1285 tiles checked, 14 real errors fixed, 8 accepted false positives).

### (g) Known risks and unverified items

- Retry-later and Run-N-tiles buttons never click-tested (they spend credits: need the owner's yes).
- `--retry-no-buyer` also processes cleaned leads; `--named-only` filters only the `no_buyer` set.
- `batch_no_spend` is empty until enrich, signals, select and draft run with `spend_context`: none of the 986 existing `cost_log` rows has a `lead_id`.
- Flash-Lite model id `gemini-3.1-flash-lite` and prices 0.25/1.5 per million tokens are unverified.
- Not yet verified live: enrich/signals on a FULL batch of 100 on the VM (3 leads measured, peak 124 MB RSS); deeper walk caps; sub-tiling saturated tiles; the walk on the daily schedule unattended.
- "City of X" / "X Township" tile names untested against Apify's `locationQuery`.
- Verified live 2026-11-14 (rehearsal to the operator's own Gmail, test leads since deleted): approve on /review, `draft`, `send` dry run and `--confirm`, Gmail `send_draft`, thread ids, reply reading (bare decline, opt-out, positive, auto-reply, bounce), Touch 2/3 threading, `gemini-3.1-flash-lite`, and the Vertex-to-Groq fallback (forced Vertex failure and the budget-gate path, real Groq `openai/gpt-oss-120b`, JSON valid, `groq` cost rows written; Groq's 8K tokens-per-minute wall not hit by tiny prompts). The VM's Gmail token comes from Secret Manager. A reply can need about a minute before `replies` sees it.
- The suite hits the real Supabase project: one pytest process at a time (`mkdir /tmp/gtm-pytest.lock`).
- `settings` table has a stray `weekly_target` row (200) equal to the default: delete if the owner never set it.
- Local noise files `web/tsconfig.tsbuildinfo` and `web/next-env.d.ts`: ignore.
- A wrongly suppressed lead (including a wrong `not-interested`) can only be fixed in the database.
- Deferred minors: Plan 1: `setting("typo")` raises a bare KeyError; paid-mode check ignores the pending amount (can overshoot a cap by one call); `require` is check-then-act; `llm.py` reads prices after the paid call; worker exception in `finish` kills the loop; `enqueue` does not reject unknown kinds; no budget boundary tests. Ledger: clean.py `seen` excludes operator-rejected domains; same owner_email across different domains in one run; bounce substring match (ajo@ vs jo@); quote-cut regex can cut an opt-out that starts "On..."; HTML-only replies collapse to one line so quoted history is not stripped; bare "Stop." with no object goes to the model; `sent_at` uses local date with UTC time and Outreach page uses UTC date; Touch 3 can follow Touch 2 by a day after deferral; leads with no reachable pages are never re-judged; `reason_to_respond` shown unlabeled; groq/serper costs have no batch_id so those dashboard columns are 0; Serper out of credits stops the whole enrich run; `test_sending_lives_only_in_send_py` greps one file only.

### (h) Owner's working agreements

Concise answers; no assumptions; verify before claiming; one question at a time when brainstorming; confirm any cost before spending; never print keys. Parallel agents for independent work, each with ponytail + superpowers + graphify. Prefer deleting code to patching; no over-engineering. Subagent-driven development as in Plans 2-3. Open pages in a real browser before calling UI verified: the Plan 3b browser run caught 4 bugs the build and database checks missed.

### (i) First steps for the next session, in order

1. The owner reviews the Batch 03 drafts on `/drafts` (sample first, edit in place if needed) and approves them. The replace script already ran on 2026-11-30 (4 old drafts replaced and back to `drafted`, unapproved; 1 capacity draft cancelled, its lead back in the selected pool) and Batch 03 was drafted on the Mac the same day (66 drafts, 38 story and 28 builder, 2 capacity leads skipped). Do not run `scripts/replace_old_touch1.py` again.
2. Deployed on 2026-12-01 (main at 904bbdd). Future deploys: only with the queue idle (a deploy cancels a running job).
3. Owner approves leads on `/review`, decides the footer (opt-out line, postal address), then starts the first real send himself (ramp 20, +3 a day). Batch 03 follow-ups (Touch 2 and 3) were never sent: plan them.
4. `recontact_on` is the owner's switch, off until he decides. Up to 29 contacts (27 expected after the decision-maker check; one is a provider, one other is not a decision-maker) are the early-release set (`release-early --source-ref Batch03`); the `recontact_early_release` list is never emptied after use, which is safe (a round-2 lead's own sent touches go through the normal days test); the role-address Batch 03 row passes 60 days about 2026-12-16, after which a Batch-03-only `recontact` run with allowance 0 refuses until that row is handled.
5. Hunter reset next month: set the autopilot limit, press Resume.
6. Outside this repo: the Notion tracker page and the ChatGPT project copies of the `MedSpa/` files may still carry the old "We've worked with ..." line and need the owner's edit or re-upload. The kodoai.xyz website claims are also outside this repo. Details and the exact checks: `docs/HANDOFF-website-and-notion.md`.

Remaining small follow-up: Alaska/Hawaii UTC-day ramp edge (no AK/HI leads). (The other four small follow-ups, test-batch sweep, reply tests on a fixture mailbox, stamped allowance and the redraft edit guard, are in PR #14.)

Local reply classifier (`gtm/replies.py`): rules first (bounce, auto-reply, opt-out), then `local_kind` (bare decline of at most 6 words from allow-list `NEG_FULL`, or a clear positive cue), then the model. A bare decline suppresses the lead email, replier and business domain with reason `not-interested`. Positives are only flagged; a Gemini auto-conversation is not built.

Owner decisions still in force (design sections 15-16): batches of 100 verified selected owners; sending rules (ramp, window, pause) are in CLAUDE.md, Sending; follow-ups drafted automatically but approved in a Pending follow-ups list; budget 25,000-30,000 PKR a month (hard); Google credit ends 2027-02-09; Hunter plan only when the OS can safely run a campaign; second mailbox after Batch04.

Rulings R1-R8 from Plan 1 (parallel path-scoped commits, `tests/conftest.py` patches budget reads so unit tests skip the DB, credit ends ON 2027-02-09 fail closed, `BudgetExceeded` maps to `paused_budget`) are in git history.


## 1. What this is and where things stand

A personal "GTM OS" for med spa cold email, for one operator: Soban (KodoAI founder, soban@kodoai.xyz). Pipeline: scrape US med spas from Google Maps (Apify) > clean (plain rules) > enrich to a named decision-maker with a verified email (finders `site`, `search`, `research`, `prospeo`; Hunter Email Finder verifies; see section 5a) > judge buying signals from the lead's own website (Gemini primary, Groq fallback) > auto-select > operator approves in the UI > draft (stored in the database; Touch 1 under mechanical checks, Touch 2/3 templates) > explicit send > read replies/bounces > per-batch metrics. Local Next.js UI. Supabase Postgres is the only database. The old Pakistan scraper is deleted (in git history before commit 8518f81). Spec: `docs/superpowers/specs/2026-11-09-kodoai-gtm-os-design.md`; plan: `docs/superpowers/plans/2026-11-09-kodoai-gtm-os.md`.

State: section 0 (a) and (g). Verified live also: RLS restricts every table to the operator (proved with a throwaway non-operator user); Apify, Hunter free keys, Groq, Serper and Vertex Gemini `gemini-3.5-flash` measured; suppression holds 434 imported rows; Supabase signups disabled by owner 2026-11-10.

Funnel reality (Houston, small samples): clean keeps ~63-87% (87% on the 2026-11-11 batch, 52 of 60); names are found for ~62% of cleaned leads but most fail at name > verified email, so enriched is ~17% (9 of 52, 2026-11-11 batch, after the `ovme.com` chain was dropped); website-only evidence gave 0 of 6 dated signals, so most leads will be **relevance-led with thin personalisation**. Target 100-200 emailable leads a week needs on the order of 1,000+ scraped places a week at ~15-20% yield (unverified projection) and Hunter/Prospeo credits are the real limit (section 7).

## 2. First 10 minutes

Prerequisites: macOS, `uv` (Python; pyproject says `>=3.12`, venv resolved to 3.14), Node + npm, a populated `.env` at the repo root (git-ignored; do NOT print or read values), `web/.env.local` (git-ignored; holds `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`), and `.secrets/` (git-ignored; holds `google_oauth_client.json` and the Gmail token for the operator mailbox).

```
cd "/Users/sobanahmad/Work/KodoAI/Sales & Outreach/KodoAI-GTM-OS"
uv sync
uv run pytest -q                     # ~8.5 min, HITS THE REAL SUPABASE PROJECT. One pytest process at a time
cd web && npm install && npm run dev # UI on http://localhost:3000; login = emailed magic link to the operator address
cd web && npx tsc --noEmit           # typecheck
cd web && node --env-file=.env.local --env-file=../.env --import tsx scripts/verify.mts        # UI write actions under RLS (seeds then deletes TEST rows)
cd web && node --env-file=.env.local --env-file=../.env --import tsx scripts/rls_intruder.mts  # non-operator sees/changes nothing
uv run python -m gtm.cli --help      # every pass
```

Env variable NAMES (values never in docs): `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (script-side only), `APIFY_API_KEY` (+`_2`..`_9`), `HUNTER_API_KEY` (+`_2`..`_9`), `GROQ_API_KEY`, `GEMINI_AGENT_PLATFORM_API_KEY`, `PROSPEO_API_KEY`, `ICYPEAS_API_KEY` and `ANYMAIL_API_KEY` (both optional, only `scripts/email_pilot.py`), `HARVEST_API_KEY`, `SERP_API_KEY` (+ `SERP_PROVIDER=serper`); the old `GEMINI_API_KEY` setting is gone (an AI Studio key `GEMINI_STUDIO_API_KEY` may sit in `.env`; unused, its prepaid credit is depleted), `GOOGLE_OAUTH_CLIENT_FILE`, `DAILY_CAP`, `RAMP_START`, `RAMP_STEP`, `PAUSE_BOUNCE_RATE`, `PAUSE_MIN_SENDS`, `SIGNAL_MAX_AGE_DAYS`, `POSTAL_ADDRESS`, `AD_DISCLOSURE`, `OPT_OUT_LINE`. Only `gtm/config.py` reads the environment. VM: SIGNAL_MAX_AGE_DAYS=90 is a systemd env (/etc/systemd/system/gtm-worker.service.d/signals.conf, deploy/bootstrap.sh); runtime sending settings live on the Settings page.

## 3. Architecture and file map

All Python is run as `uv run python -m gtm.cli <pass>` from the repo root. Lead identity = Google place ID, globally unique. LLM only judges/phrases; rules and code gate.

| File | Role |
|---|---|
| `gtm/config.py` | `Settings`, the only environment reader; numbered key lists |
| `gtm/db.py` | `get_db()` (secret key client), `fetch_all(build)` pages past the 1000-row API cap |
| `gtm/status.py` | `Status` enum (14 values) |
| `gtm/costs.py` | `log_cost(provider, units, usd, batch_id, lead_id, note)` into `cost_log` |
| `gtm/apify.py` | Actor run with hard `maxTotalChargeUsd` (min 0.50), picks key with most remaining budget |
| `gtm/scrape.py` | `new_batch`, `scrape_input`, `place_to_lead`, `scrape_city` (insert-new-only; default queries "med spa","aesthetics clinic","botox" with website filter) |
| `gtm/clean.py` | `clean_decision` + `run_clean`: closed, no_website (booking/social platform domains, plus tenant suffixes like `*.as.me`, `*.acuityscheduling.com`, `*.squareup.com`), not_us, `not_a_clinic` (academy/school/training/university/college in name or categories; a real med spa named "Academy" is a known miss), category, day_spa, chain (chains.txt or brand repeated >=3 in batch), duplicate_domain (most reviews wins). `chains.txt` now has `ovme` (uncommitted edit seen 2026-11-11); it matches lead names, not domains |
| `gtm/buyer.py` | `is_role_email`, `is_decision_maker` (MedSpa section 3), `pick_buyer` (verification `valid` AND score >= 75, role addresses never) |
| `gtm/hunter.py` | `HunterPool`: Domain Search, Email Finder, key rotation, `OutOfCredits` |
| `gtm/sitescrape.py` | Free owner-name scrape of About/Team/Contact pages + JSON-LD; `http_fetch` |
| `gtm/search.py` | `serper_search` |
| `gtm/owner_search.py` | "owner of <domain>" search, Groq reads results, `validate_owner` code guard, then Hunter Email Finder |
| `gtm/enrich.py` | `site` and `hunter` finders, `run_enrich`: tries finders in order, stops at first verified buyer. A failed lead stays `no_buyer` but keeps its best named decision-maker (`owner_name/title/email`, `email_verified=false`); retries reuse it. Out of credits leaves leads `cleaned` |
| `gtm/researcher.py` | `research` finder: Gemini function-calling loop (web_search via Serper, fetch_page), then `validate` code guard, then Hunter Email Finder |
| `gtm/prospeo.py` | `prospeo` finder: Enrich Person by name + company website, verified emails only |
| `gtm/harvest.py` | `harvest` finder (opt-in): HarvestAPI LinkedIn profile lookup, USD budget cap |
| `gtm/llm.py` | `complete_json`: Vertex Gemini `gemini-3.5-flash` primary; replies use `REPLY_MODEL` `gemini-3.1-flash-lite` via `complete_reply_json`, priced by `gemini_lite_*` settings (model id and prices unverified) (retries 429/503), Groq `gpt-oss-120b` fallback (token-per-minute `Throttle`) |
| `gtm/signals.py` | `fetch_evidence` (13 site paths, booking platform detection), `validate_signal`, `judge_to_signal`, `run_signals` |
| `gtm/select.py` | `select_decision`, `blocked_reason`, `_blocklists`, `run_select` (model writes only the one-line reason, with a code fallback) |
| `gtm/mailboxes.py` | `assign_mailbox` (sticky, least-loaded, optional restriction) |
| `gtm/draft.py` | `check_draft` (mechanical writing rules, `past_work_claim`), `opener_for`, `render_touch1` (fixed text, no model call), `build_followup`, `footer`, `run_draft` (needs `approved=true`; skips non-`conversion_recovery` leads and names that are empty or start with a title such as `Dr.`, marking them `reject_reason` `no_touch1_text` or `no_owner_name`; they stay `selected` and show as Skipped on `/drafts`), `run_followups` |
| `gtm/gmail.py` | OAuth, `create_draft`, `send_draft`, `parse_message`, `thread_messages`, `recent_bounces` |
| `gtm/send.py` | `allowance`, `should_pause`, `send_tick` (the one sender, run by the worker on its own thread; see CLAUDE.md, Sending) |
| `gtm/replies.py` | `classify_reply` (rules first: bounce, auto-reply, opt-out; then `local_kind`: bare-decline allow-list `NEG_FULL` and positive cues; the model decides the rest), `apply_reply` (negative: suppression reason `not-interested`), `run_replies` |
| `gtm/import_history.py` | Notion history lines into `suppression` (idempotent) |
| `gtm/cli.py` | argparse entry point (`build_parser()`), one subcommand per pass, plus `worker` and `enqueue` |
| `gtm/settings_store.py` | `setting(key)` / `set_setting` over the `settings` table, `DEFAULTS`, 60 s cache |
| `gtm/budget.py` | Daily provider caps and the paid-Gemini gate; `BudgetExceeded` (the worker maps it to `paused_budget`) |
| `gtm/jobs.py` | `enqueue`, `claim` (atomic `claim_job` RPC), `finish` (only ends `running` jobs), `requeue_stale` (fails a job after 3 attempts) over the `jobs` table |
| `gtm/worker.py` | `gtm worker`: polls `jobs`, runs allowed passes through the CLI parser with stdout captured as the result, and runs `send_tick` on its own thread |
| `gtm/data/` | `signal_prompt.md` (condensed MedSpa Touch-1 sections 4-5; a test pins the vector names), `chains.txt` |
| `deploy/` | VM bootstrap, `deploy.sh` (git archive over `gcloud compute ssh`), `fetch_secrets.py`, systemd unit, DB latency script; see `docs/runbooks/cloud-runner.md` |
| `supabase/migrations/0001_init.sql` | 6 tables, RLS on |
| `0002` | `leads.categories text[]`, `leads.closed` |
| `0003` | `leads.select_reason` |
| `0004` | `touches.subject/body/objective` |
| `0005_rls_single_operator.sql` | policy `operator_only` per table: JWT email must equal soban@kodoai.xyz (edit it in every policy to change operator) |
| `0006_batch_metrics_view.sql` | `batch_metrics` view, `security_invoker=true` |
| `0007_jobs_settings.sql` | `settings` and `jobs` tables, `claim_job`, `spend_summary` view |
| `0008_claim_job_search_path.sql` | `claim_job` gets a fixed `search_path` |
| `0009_job_heartbeat.sql` | `jobs.heartbeat_at`; `claim_job` sets it |
| `0010` / `0011` / `0012` | `coverage` table, `leads.batch_no`, `leads.tz`; `claim_job(include_test)`; `batch_no_spend` view |
| `gtm/coverage.py` etc. | Plan 3a: walk, coverage seeding, time zones, fetch fallback (`gtm/data/metros.csv`); `gtm/places.py` is PARKED (section 0 (e)) |
| `web/app/scrape/page.tsx`, `web/app/batches/page.tsx` | Plan 3b: Scrape & Coverage (tiles, run N tiles, retry) and Batches (spend per batch of 100, retry-later) |
| `web/app/{page,layout,globals.css}` | Shell |
| `web/app/login/page.tsx` | Email-link login (shouldCreateUser false), optional password |
| `web/app/leads/page.tsx` | Filters (status, batch, city, state, vector, has email), sort, row detail with evidence |
| `web/app/review/page.tsx` | `selected` leads with reason + evidence; bulk approve/reject, per-lead override |
| `web/app/outreach/page.tsx` | Sequence tracker, mailbox pause clear (reply outcomes and Mark booked moved to `/replies`). Other pages: see CLAUDE.md, Commands |
| `web/app/metrics/page.tsx` (`/dashboard` redirects to it) | Plan 6 Metrics: batches of 100 with rates, money, history, angles, where leads die; the per-scrape-run funnel is a collapsed detail |
| `web/lib/dashboard.ts` | Pipeline funnel and spend per outreach batch of 100 (`leads.batch_no`, same rules as the `batch_metrics` view, spend from `loadBatchNos`); scrape runs (scraped > 0). Pure logic checked by `web/scripts/dashboard_unit.mts` |
| `web/lib/metrics.ts` (+ `metricsData.ts`, `metricsFormat.ts`) | Plan 6 definitions and pure logic (cohorts, rates, cost attribution, history buckets), the loader and the page formatters. Checked by `web/scripts/metrics_unit.mts` and `metricsformat_unit.mts` |
| `web/lib/home.ts` + `homeData.ts` + `web/app/page.tsx` | Plan 6 Home: next action, warnings, budget meter. Checked by `web/scripts/home_unit.mts` |
| `web/lib/replies.ts` + `repliesData.ts` + `web/app/replies/page.tsx` | Plan 6 Replies page (needs a look, positive, booked, declined, bounced) |
| `web/components/LeadActivity.tsx` + `web/lib/leadActivity.ts` | Plan 6 per-lead cost and touches panel in the Leads detail |
| `web/app/settings/page.tsx` | Owner settings (budget, Google credit, Allow paid Gemini, API prices, daily caps), spend meter from `spend_summary`, last 50 jobs with enqueue, cancel (queued) and retry (failed or paused_budget). `web/lib/settings.ts` mirrors `DEFAULTS` in `gtm/settings_store.py` |
| `web/components/Evidence.tsx` | Quote + summary + source link display |
| `web/lib/args.ts` | `splitArgs`: shell-style splitting so quoted job args (`--query "med spa"`) work |
| `web/lib/{supabase,actions,fetchAll,types,useRequireSession,settings}.ts` | Browser client (publishable key + operator session), the write actions, paging, types, session guard |
| `web/scripts/verify.mts`, `rls_intruder.mts` | Live verification scripts (use the secret key from `../.env`; never bundled) |
| `scripts/*.py` | One-off spikes and measurement scripts (spike_apify*, spike_hunter*, spike_llm, measure_*, capture_owner_names). Not part of the app |
| `tests/` | `test_clean, config, costs, draft, enrich, gmail, harvest, hunter, import_history, llm, metrics, packaging, paging, prospeo, replies, researcher, scrape, search, search_owner, select, send, signals, sitescrape` plus Plan 1 files `test_budget, cli, jobs, settings_store, worker`, with `support.py` and `conftest.py` |
| `MedSpa/` | Owner's outreach rules (section 11) |
| `docs/spikes/` | Measurements (section 7) |
| `docs/handoffs/` | **STALE**: three handoffs from the deleted Pakistan scraper era (Houston/Hunter keys/ICP). Not about this OS; historical only |

## 4. Data model and lead statuses

Tables (all RLS operator-only): `batches` (one per scrape: city, state, query), `leads`, `touches`, `mailboxes`, `suppression`, `cost_log`; view `batch_metrics`.

- `leads`: place_id (unique), name, website, domain, address, city, state, category, categories[], closed, rating, review_count, owner_name/title/email, email_source, email_verified, signal jsonb, vector (`conversion_recovery`|`capacity`|`rebooking_retention`), signal_led, approved (default false), status, reject_reason, select_reason, mailbox_id (sticky), batch_id.
- `touches`: lead_id, touch_no (1,2,3), gmail_draft_id, gmail_thread_id, scheduled_for, sent_at, outcome, subject, body, objective. Unique (lead_id, touch_no). Statuses: see CLAUDE.md, Sending.
- `suppression`: email and/or domain, reason (`notion-contacted`, `notion-bounce`, `do-not-contact`, `not-interested`, `opt-out reply`, `bounce`). One entry blocks the whole company.
- `mailboxes`: address, daily_cap, enabled_on, paused, paused_reason.
- `cost_log`: provider (`apify`, `hunter`, `serper`, `groq`...), units, usd, batch_id, lead_id, note.

Lead statuses and cadence: see CLAUDE.md, Rules. Notes: a signalled lead failing a non-suppression rule stays `signalled` with `reject_reason`; a suppressed lead becomes `suppressed`.

## 5. How each pass is run

Commands, flags and the job queue: see CLAUDE.md, Commands. Cost facts not stated there:

- `scrape` spends Apify credit (~$0.005/place incl. website filter; hard cap per run via `--max-usd 0.50`); creates a batch, inserts new leads as `scraped`, never touches known place IDs.
- `enrich` spends Hunter credits, Prospeo credits, Serper queries and Gemini tokens: use `--limit` first. Stops on out-of-credits; a capped job ends `paused_budget`. See 5a.
- `signals` uses Gemini tokens (Groq fallback) and refuses if the recency window is unset (`SIGNAL_MAX_AGE_DAYS`). `clean` is free.
- `draft` and `followups` store drafts in the database (LLM tokens for Touch 1; Touch 2/3 are templates); the Gmail draft is created at send time. `replies` reads Gmail (read-only) and writes opt-outs and bare-decline `not-interested` replies to `suppression`; positives are only flagged.
- `import-history FILE` lines: `email|website|status|reply type|DNC` (Notion columns Email, Website, Status, Reply Type, Do Not Contact); idempotent. A new mailbox needs its own warm-up and DNS check first.

### 5a. Enrich in detail (as of 2026-11-11)

- **Buyer rule:** named decision-maker (founder/owner/CEO/president/COO/executive director; MedSpa section 3) plus an email with verification `valid` AND score >= 75 (owner ruling 2026-11-23; was 80). Owner ruling 2026-11-10: personal or business email both fine if verified; `accept_all` stays out. A role address never qualifies.
- **Finders, in order, stop at first verified buyer:** `site` (free site scrape for a name, then Hunter Email Finder), `search` ("owner of <domain>" Serper search, LLM reads results, code guard, then Email Finder), `research` (Gemini loop with web_search + fetch_page; max 6 turns, 8 searches, 10 fetches per lead; runs only for leads with no named owner; then Email Finder), `prospeo` (Enrich Person for each named owner, `only_verified_email`; 1 credit only on a find; calls spaced 2 s, 429 retried; VERIFIED counts as score 100 because Prospeo gives no score).
- **Opt-in via `--finders`:** `hunter` (Domain Search; Houston run: 33 credits for 1 enriched lead) and `harvest` (HarvestAPI LinkedIn; no emails found in ~22 lookups, ~$0.004/profile). Email Finder inside site/search spent 19 credits for 4 enriched.
- **`research` code guard:** the name must appear verbatim in fetched text or a search snippet, the text must be about THIS business, a decision-maker title or "founded by" must be near the name, first AND last name required, directory/list pages rejected, Medical Director / Managing Member / Partner alone rejected. Wrong-attribution lesson: it once put the owner of a different clinic on Miliv Med Spa; the owner confirmed the correct names for that and one other lead by hand.
- **Saved names:** a failed lead keeps its best named decision-maker (status stays `no_buyer`, `email_verified=false`), and retries or later finders reuse it. A retry never erases a saved email (bug fixed 2026-11-10).


**Recommended order for the first small batch** (owner approves each paid/send step):
1. Re-pull Notion Batch03 (all five columns) and `import-history` before every new batch (last done 2026-11-10: 32 rows, nothing new). Check suppression count grew sensibly.
2. `scrape --city <one> --state <ST> --max-places 20` (about 3 queries x 20 places, roughly $0.30 to $0.50, under free credit). Note the batch id.
3. `clean --batch ID`. Inspect counts.
4. `enrich --batch ID --limit 20` (watch Hunter and Prospeo credits; free keys only).
5. `signals --batch ID`, then `select --batch ID`.
6. UI Review page: approve a handful (5 to 10) after reading evidence.
7. UI Drafts page: sample review, then Approve all (the database text is what goes out).
8. UI Send page: Start sending. Then `replies` next day; follow-ups are drafted by the OS and approved in Pending follow-ups.

## 6. Decisions

### Owner decisions (Soban)
- US only: no Canada, no day spas. Supabase Postgres is the single database (no Google Sheet).
- Decision-maker = founder, owner, CEO or equivalent (MedSpa section 3 also adds COO, executive director, owner medical director). No role addresses (info@ etc.); franchise-local contacts and assistant/former/retired titles excluded.
- Target 200 ready-to-email leads a week. More mailboxes will be added later (multi-mailbox from day one).
- Opt-outs are detected from replies and honoured automatically.
- Footer fields `POSTAL_ADDRESS`, `AD_DISCLOSURE`, `OPT_OUT_LINE` are deliberately EMPTY, knowing CAN-SPAM requires all three (FTC guide read 2026-11-09; penalties up to $53,088 per email; not legal advice). The builder must not invent them or block sending on empty.
- Hunter plan decision still pending (2026-11-11); do not buy until the owner decides. Email rule ruling 2026-11-10: verification `valid` AND score >= 80 (lowered to 75 on 2026-11-23), personal or business email both fine, `accept_all` excluded. No paid Apify top-up without asking.
- Send is always a separate explicit step from draft.
- Gate answers (2026-11-10): ramp/cap defaults accepted, later recalibrated from sending history (section 7).

### Assistant rulings (every "Ruling:" line from the ledger, with cost if wrong)
History only; the current rules are in CLAUDE.md, Sending.
Ledger source: `.superpowers/sdd/2026-11-09-kodoai-gtm-os/progress.md` (git-ignored; copied here). Where the ledger gave no cost, it says "none stated".

| # | Ruling | Cost if wrong |
|---|---|---|
| Setup | Work on a branch in place, not a worktree (`.env` is git-ignored; user chose native execution). Branches since merged to main | None |
| Pre-flight | Settings also gets `pause_bounce_rate` (0.03) and `pause_min_sends` (20) because thresholds were to be "in config" | None stated (later recalibrated to 0.05/40 in `.env`) |
| Pre-flight | Add `list_replies(svc, since)` to gmail.py in T15 | None stated (became `thread_messages`/`recent_bounces`) |
| Pre-flight | T13/14/15 take `gmail_for: Callable[[str], Resource]` because there are many mailboxes | None stated |
| T1 | Applied migration via the plugin_supabase MCP to project alvxsbnfthvaiquhytig (verified empty first; same project as SUPABASE_URL) | None, tables new and empty |
| T1 | venv resolved to Python 3.14 though the plan says 3.12; unpinned | Minor version drift |
| T2 | Apify rejects `maxTotalChargeUsd` below $0.50, so tile runs cut from 4 to 2 to stay under the $2 cap | Coverage comparison uses 2 tiles not 4 |
| T7 | Optimised scrape queries (ran A2, $0.6304): on-ICP rule = categories-list-or-name; default queries "med spa","aesthetics clinic","botox" without categoryFilterWords | Query set tuned on one tile of one metro |
| T8 | Added `leads.categories text[]` and `leads.closed` (migration 0002) | Two extra columns |
| T8 | `run_actor(run_input) -> (items, usd)` injected; Apify key picked by most remaining free budget (min cap $0.50) | None |
| T9 | Duplicate-domain winner = place with most reviews (plan said "keep first") | A different sibling location is kept |
| T9 | A lead with no state passes `not_us` (scrape is already countryCode=us) | None stated |
| T9 | Brand repeated >=3 times in a batch is a chain (threshold is a guess; chains.txt seeded with 8 chains) | None stated |
| T9 (correction) | Measured cleaning survival is ~63%, not the 80% first written in funnel.md; fixed there | n/a |
| T10 | Finders take the lead row (domain+name+city), not a bare domain (business-match guard needs the name) | Tests changed |
| T10 | Built `gtm/llm.py` early with Groq `Throttle` (8K tokens/min); T11 reuses it | None (reused) |
| T10 (superseded 2026-11-11) | Default finder order was `site,search,hunter`; now `site,search,research,prospeo`, `hunter` and `harvest` opt-in (measured, section 7) | Credits wasted on Domain Search if re-added |
| T10 | Added `gtm/search.py` (Serper) and `gtm/owner_search.py` after Soban suggested "owner of <domain>" search | None stated |
| T11 | v1 evidence is the lead's own website only (Apify review text is an add-on not scraped); 0/6 dated signals, so mostly relevance-led | Thin personalisation until a social/search source is added |
| T11 | `signal_prompt.md` is a condensed copy of MedSpa Touch-1 sections 4-5 (full 26 KB won't fit Groq's 8K tokens/min); a test pins the three vector names | Drift if the MedSpa file changes |
| T11 | `is_decision_maker` follows MedSpa section 3 (adds COO, executive director; franchise titles hard stop) | A franchise owner with real authority is skipped |
| T11 | MedSpa allows day spas and Canada but Soban's chat instructions exclude both and win by section 1 authority order | None stated |
| T12 | Added `leads.select_reason` (migration 0003) | None stated |
| T12 | A lead failing a non-suppression rule stays `signalled` with `reject_reason` (re-evaluated next run); suppressed leads become `suppressed` | Failed leads re-checked each run (no model calls) |
| T12 | `contacted`/`suppressed` sets hold lowercase emails AND domains so one entry blocks a company (MedSpa: one Touch 1 per company) | None stated |
| T12 | Platform-contradiction screening is not in code; Review page shows detected platform | Operator must eyeball it |
| T13 | Migration 0004 adds `touches.subject/body/objective` | None stated |
| T13 | Touch 2/3 are filled templates, no model; objective is a noun phrase the model writes with Touch 1 | None stated |
| T13 | Touch 1 word count includes greeting and signature (45-70); Touch 2/3 exclude them (10-35, 15-40) | None stated |
| T13 | `run_draft`/`run_followups` take `gmail_for` | None stated |
| T13 | Footer values appended AFTER checks so they never count toward word limits | None stated |
| T13 (limit) | `check_draft` is mechanical only; cannot verify the model's signal/handoff sentence is faithful to evidence, so drafts stay in Gmail for review | Operator must read drafts |
| T14 | Send is dry-run unless `--confirm` | None stated |
| T14 | Complaints are not detectable via Gmail API in v1; pause uses bounce rate only | A spam-complaint pause relies on the operator noticing |
| T14 | Ramp defaults 10/+5/cap 40 per Soban's gate answer (since overridden in `.env`) | None stated |
| T14 | Follow-ups sort before new leads when allowance is short; held (not cancelled) when another lead at the same company was already emailed | None stated |
| T15 | gmail.py gained `parse_message`/`thread_messages`/`recent_bounces`; bounces found by searching mailer-daemon mail | None stated (live behaviour unverified) |
| T15 | `bounce` is a sixth reply kind (apply sets `bounced`) | None stated |
| T15 | Opt-out suppresses the lead's address, the replier's address and the BUSINESS domain, never a free-mail domain | None stated |
| T15 | `new_text()` strips quoted history so our own footer ("stop") cannot cause a false opt-out | None stated; see deferred quote-cut bug |
| T15 (limit) | An auto-reply is re-seen each run; a real reply saying "out of office" is misread as `auto_reply` | Operator should skim replies |
| T16 | Browser-only app (supabase-js + publishable key + operator session), no server components; email-link login, optional password | None stated |
| T16 | RLS verified with a minted one-off session (generate_link + verifyOtp) | None |
| T17 | Write actions live in `web/lib/actions.ts`, verified by `verify.mts` (secret key only in that dev script) | None |
| T18 | Outreach page = read plus 3 DB writes (clear pause, mark outcome, mark booked); no send button, no draft editing (a DB copy of the body would diverge from the Gmail draft; true until Plan 4) | None stated |
| T18 | Sent-today and sequence tracker computed from touches in the browser; ramp allowance not shown (ramp numbers live in Python settings) | None stated |
| T19 | `batch_metrics` reports Hunter in credits, not USD (no plan priced) | A dollar figure appears once a plan is chosen |
| T19 | Funnel columns count leads that reached each stage from surviving data (one status per lead, no stage timestamps); operator-`rejected` counts as past cleaning, rule-`rejected` does not | None stated |
| T19 | View is `security_invoker` so RLS applies; test proves signed-out read returns nothing | None |
| T19 | Deleted four empty "Metrics TX 2026-11-10" batches left by its own failed fixture; fixture now always cleans up | None |
| Final | Fixed gtm/data untracked (stale `data/` gitignore rule hid the prompts and chains; fresh clone failed at import) | Fixed |
| Final | RLS migration 0005 pending Soban's confirmation: only Soban can approve (reviewer graded it Critical before real data). **Resolved 2026-11-10**: applied; only `operator_only` policies remain; `rls_intruder.mts` passes | Resolved |
| Import | `assign_mailbox`/`run_draft` take an optional mailbox restriction (`gtm draft --mailbox ADDR`) because the real soban@kodoai.xyz row now exists and tests must not pick it | None stated |
| Final | Fixed test cleanup that deleted production suppression rows (wiped 6 imported rows; also could wipe real opt-outs). Now `tests/support.py purge_test_suppression` deletes only the tests' own addresses; importer reason is `notion-bounce`. 6 rows restored; suppression = 434 after a full reply+send test run | Fixed |


## 7. Measured numbers and settings (sources in `docs/spikes/`)
History only for the Derived settings row; the current rules are in CLAUDE.md, Sending.

| Item | Number | Source |
|---|---|---|
| Apify price | $0.004/place; website filter +$0.001; min per-run cap $0.50; run script spend $1.476 of $2 cap | `apify.md` |
| Coverage | One broad search stops at 120; 0 of 73 tile places in the broad 120, so narrow tiles by suburb needed; tiles-per-metro NOT measured | `apify.md` |
| Cleaning survival | ~63% kept (155 of 237 unique places; ~$0.008-0.009 per kept place) | `apify.md`, `funnel.md` |
| Hunter | 1 credit per Domain Search returning results, 0 if empty; Email Finder 1 only if found; 42% domains return any email; 9% (4 of 45) verified decision-maker; 55% of emails had no title | `hunter.md` |
| Owner-name lever | Site scrape 5/45 names (11%); Serper+Groq 24/45 (53%) names; verified emails 4/45 (9%) after Email Finder (7 emails, 3 accept-all) | `owner_lever.md` |
| Plan sizing | Hunter-only at 200/week needs ~2,200 domains, ~930 credits/week (~4,000/month): Growth ($149/mo); Starter ($49/mo, 2,000 credits) covers ~100/week. Apify ~$21/week at that volume. Pricing read 2026-11-10 | `funnel.md`, `hunter.md` |
| Sending capacity | 200 leads/week x 3 touches ~ 600 emails/week ~ 85-120/day, about 3 mailboxes at 40/day | `funnel.md` |
| LLM (current) | Primary: Vertex Gemini `gemini-3.5-flash`; reply classification uses `gemini-3.1-flash-lite` (`REPLY_MODEL`, `complete_reply_json`, `gemini_lite_*` prices; model id and prices unverified) (endpoint aiplatform.googleapis.com, billed to the owner's Google Cloud credit). Fallback: Groq `gpt-oss-120b`. `gemini-3.8-flash` also works (similar quality, slower in one run), not used. AI Studio key prepaid credit depleted, unused. Groq Developer tier was unavailable when tried. The two rows below are the older free-tier spike and predate this change | session facts 2026-11-11; `llm.md` is stale on primary/fallback |
| Groq | `openai/gpt-oss-120b` 20/20 valid JSON, ~1 s; limits 30 RPM, 1K RPD, 8K TPM, 200K TPD (free-tier status of these numbers unconfirmed); ~50-60 evidence-heavy leads/day | `llm.md` |
| Gemini (free AI Studio tier, old) | `gemini-3.5-flash` only 10/20 valid (429/503), median 32 s; grounding 429. Superseded by the Vertex key above | `llm.md` |
| Signals | Website-only: 0 of 6 dated current signals; 5 of 6 relevance-led with handoff, all `conversion_recovery` | `signals_dry_run.md` |
| Gmail limits | Workspace paid 2,000/day/user, trial 500/day; plan type of kodoai.xyz unknown (owner to confirm) | `gmail.md` |
| Houston batch e11d97b6 (2026-11-11) | 60 scraped (3 queries x 20, $0.30), 52 cleaned (87%). Names for ~62% of cleaned. Enriched: 5 first run, 8 after saved-name retry + Prospeo, 10 after `research`, 9 after the `ovme.com` chain was rejected by a re-check of the batch against the current clean rules (of 52). Then `signals` (8 relevance_led, 1 no_handoff) and `select` (8 selected, awaiting operator approval in the UI; nothing drafted or sent). Owner-confirmed 2026-11-11: Jamie Marcelle (joinskindeep.com) and Isam Balat (myplazawellness.com) are the right owners but Hunter and Prospeo found no email for them (names kept, status no_buyer); the researcher's Amy Woehrmann for Miliv Med Spa was wrong (she owns Glow Medical Aesthetics) and was cleared. Six Hunter emails were `accept_all` with scores 72-79 (fail both rules); one chain CEO (ovme.com) was `valid` but Domain Search confidence < 80 | session measurement; no spike file for the funnel itself |
| `research` live run | ~100 Serper searches, 169 Gemini calls (~372K tokens), 3 Hunter credits, 10 new names, 2 new verified emails | `owner_routes.md` |
| Owner routes and other finders | Per-route counts, costs and verdicts (NPI, profiles, Apify contacts add-on, Prospeo, Tomba, Lusha, Harvest, others) | `owner_routes.md` |
| Cost | ~$0.0087 per cleaned lead for scrape; Hunter and Prospeo credits are the real limit. Prospeo free credits: 83 left, renew 2026-11-24 | session facts 2026-11-11 |
| Other enrichers (2026-11-10 status check) | Tomba free, 25 searches/5 per day, ends 2026-11-28; Apollo key lacks scope. Later results in `owner_routes.md` | `enrichers.md` |
| Sending history | Batch01-03: 218 Touch 1, 12 bounces (5.5%), 4 negative, 2 out of office, 0 positive; busiest day 20; nothing logged after 2026-10-12 | `sending_history.md` |
| Derived settings (history; owner changed ramp to +3 and pause to 3% over 20 on 2026-11-14) | RAMP_START=20, RAMP_STEP=5, DAILY_CAP=40, PAUSE_BOUNCE_RATE=0.05 over >=40 sends (7-day window), SIGNAL_MAX_AGE_DAYS=90. Judgment calls, not provider rules | `sending_history.md` |
| Mailbox | soban@kodoai.xyz warmed with MailReach (18 conversations, ~40-54 warm emails/day, flat); domain ~3 months old (session fact, not in files). Earlier spec text said 15-30/day and 99% inbox | spec section 3 |

Measurement record for the 2026-11-11 owner-finding experiments: `docs/spikes/owner_routes.md`.

## 8. Safety rules and anti-goals

Rules: CLAUDE.md Rules. Also:

- Never wipe real suppression rows: db tests must clean up only their own rows.
- RLS: every table restricted to the operator email in policies (migration 0005). The browser uses the publishable key + operator login.
- Shared platforms (visibook.com etc.) and free-mail domains are never domain-suppressed. Replies are read before the send tick and before follow-up drafting, so a Day 2 "stop" blocks Day 3 (sender: `send_tick`; one sender, see CLAUDE.md, Sending).

## 9. Open items and next steps (priority order)

| # | Item | Who |
|---|---|---|
| 1 | Re-pull Notion Batch03 in the five-column format and run `import-history` before EACH new batch (done 2026-11-10: 32 rows, nothing new) | Owner supplies lines; assistant runs import |
| 2 | First real send, ON HOLD by the owner until the whole flow is signed off: small batch via Review, Drafts and Send pages; live-verifies thread and bounce reading on real recipients | Assistant drives; owner approves each paid/send step |
| 3 | Hunter free credits reset next month; decide the plan if more volume is needed. Prospeo free credits renew monthly | Owner decides |
| 4 | Chains: `ovme` added to `chains.txt` (matches by name); check other multi-location groups with the same pattern when they appear | Assistant |
| 5 | Name > email is the bottleneck (accept_all, score < 75): decide whether to accept `accept_all` with a lower bar or buy more verification credits | Owner decides |
| 6 | Confirm Workspace plan (paid vs trial) for kodoai.xyz send limits | Owner |
| 7 | Add mailboxes (each needs warm-up and DNS check) for 200/week | Owner |
| 8 | Richer signal sources (Instagram/Facebook posts, Google Business updates, job boards, news; not measured) | Owner decides; assistant measures |
| 9 | Deferred minors: section 0 (g) | Assistant, when relevant |
| 10 | Stale docs: bannered 2026-11-12 (`docs/handoffs/*`, `docs/spikes/llm.md`, `docs/spikes/funnel.md`); do not use them as current | Done |
| 11 | **Next:** finalise the email drafting rules and the angle strategy: see `docs/NEXT-email-strategy.md` (unparked 2026-11-29) | Owner + assistant |
| 12 | Plans 1-9 and the UI redesign are built (section 0 (a)) | Done |
| Done | Supabase signups disabled (owner, 2026-11-10); `.env.example` updated (Serper, Gemini, Prospeo, Harvest names); CLAUDE.md pass list updated | |

## 10. Known gotchas and traps

- Worker leases: migration 0009 heartbeat replaced the 60-minute stale rule, so a second worker no longer re-runs a live job. A restart (`deploy.sh`, `systemctl stop`) cancels a running job: deploy only when the queue is idle (section 0 (b)).
- DB tests (`-m db`, most of them) hit the **real** Supabase project. One pytest process at a time. They must delete only their own rows (`tests/support.py purge_test_suppression`); an earlier cleanup keyed on reason alone deleted real suppression rows.
- Supabase MCP destructive SQL asks for a confirmation that expires after 2 minutes; the user must approve promptly (the 0005 migration expired twice). Two Supabase MCP servers exist (`mcp__supabase__` needed re-auth; `mcp__plugin_supabase_supabase__` worked).
- PostgREST bulk inserts need identical keys on every row. The API caps reads at 1000 rows: always use `gtm.db.fetch_all`.
- macOS `sed -i ''`. The harness once blocked an oddly quoted multi-line shell command as a possible `rm`; keep shell commands simple.
- `.gitignore` contains a catch-all `.*` and `*.csv`: new dotfiles are ignored unless tracked (`.env.example` is tracked). An earlier stale `data/` rule hid `gtm/data/`; `tests/test_packaging.py` guards that.
- Groq's 8K tokens/min is its real throttle (now the fallback only); the free AI Studio Gemini tier was flaky; do not feed the full MedSpa Touch-1 prompt (26 KB) to the model.
- Check `.env` for stale leftovers from the old project (POSTGRES_*, REDIS_*, PROXY_*, META_*, BROWSER_WORKERS, CACHE_TTL_*, etc.): `config.py` ignores them. Many provider keys (Apollo, Snov, Lusha, ContactOut, RocketReach, Tomba) are in `.env` but unused by code; Prospeo and Harvest are now used.
- Draft requires `selected` AND `approved=true` (set on the Review page); selecting alone drafts nothing.
- Follow-ups are held (not cancelled) if another lead at the same company was already emailed.
- Notion history is a snapshot; the OS cannot see anything sent from Notion until re-imported. Batch03 is still running there.
- `uv run` must be executed from the repo root here (pyproject is at root). The root `CLAUDE.md` is the short OS version; the old Pakistan-scraper CLAUDE.md is gone.
- Postal address, ad-disclosure and opt-out line are blank on purpose; do not "fix" them.
- A wrong owner name is the main enrich risk: never trust a model-reported name without the code guard, and check a name's company before accepting (LinkedIn name-only matches can be a different person).

## 11. Where the owner's outreach rules live

`MedSpa/` is the source of truth for email content (code carries a condensed or mechanical copy: `gtm/data/signal_prompt.md`, `check_draft`, and the fixed Touch 1 text in `gtm/draft.py`). Authority order (ledger): the owner's chat instructions win over `MedSpa/` where they conflict (US only, no day spas).

| File | Governs |
|---|---|
| `MedSpa/Med-Spa-Touch-1-Research-Master-Prompt.md` | ICP gates, buyers (section 3), signal evidence fields and vectors (sections 4-5), Touch 1 |
| `MedSpa/Med-Spa-Follow-Up-Master-Prompt.md` | Touch 2 and Touch 3 |
| `MedSpa/medspa-three-touch-playbook.md` | Approved sequence logic (signal-led vs relevance-led); live Notion page and master prompts control execution |
| `MedSpa/KodoAI-Cold-Outreach-Writing-Rules.md` | Mechanical writing rules (word counts, banned phrases, no offers in Touch 1); source for `check_draft` |
| `MedSpa/KodoAI-Med-Spa-ChatGPT-Operating-Guide.md` | Map of the above, written for the ChatGPT workflow (Oct 10, 2026) |
| `MedSpa/MedSpa-Project-Memory.md` | Standing decisions of the project |
| Notion tracker | Historic sending log and duplicate/DNC source: https://app.notion.com/p/Med-Spa-Cold-Email-Tracker-462cc5546c5082b3bab2818d126b4029 (databases Batch01, Batch02, Batch03). Still the live log for Batch03 until ~100 unique sends; imported into `suppression` via `import-history` |

Note: MedSpa gives no recency window for a "current" signal; SIGNAL_MAX_AGE_DAYS=90 is in force (VM systemd drop-in).
