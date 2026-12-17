Last checked: 2026-12-17

# CLAUDE.md

Start here: docs/README.md

KodoAI GTM OS for med spa outreach. Current state and numbers: `docs/STATE.md`. Plan: `docs/PLAN.md`. Parked items: `docs/PARKED.md`. Reference: `docs/HANDOFF.md`.

## Where to look
- Spec: `docs/superpowers/specs/2026-11-09-kodoai-gtm-os-design.md`. Plan: `docs/history/plans/2026-11-09-kodoai-gtm-os.md`.
- Operating-layer design: `docs/superpowers/specs/2026-11-12-gtm-os-operating-layer-design.md`. Six-plan roadmap: `docs/superpowers/plans/2026-11-12-gtm-os-roadmap.md`. All specs and plans with status: `docs/superpowers/INDEX.md`.
- Outreach content rules live in `MedSpa/` and are not redefined in code.
- Copy and bounce design: `docs/strategy/email-strategy.md`. Inbox placement: `docs/strategy/deliverability.md`.
- Settings, budget caps and the jobs queue: `gtm/settings_store.py`, `gtm/budget.py`, `gtm/jobs.py`, `gtm/worker.py`.
- Sheet standard: `docs/SHEET-GUIDELINES.md`. VM and gates: `docs/runbooks/cloud-runner.md`. CI and web deploy: `docs/runbooks/ci-cd.md`.
- Measurements: `docs/spikes/README.md`. Owner-finding numbers: `docs/spikes/owner_routes.md`.

## Commands
- `uv run pytest -q` runs the suite. Tests marked `db` hit the real Supabase project and clean up after themselves. `uv run pytest -q -m "not db"` skips them.
- `uv run python -m gtm.cli <pass>` runs a pass: scrape, clean, enrich, signals, select, draft, followups, send, replies. Sending rules: see Sending below.
- `enqueue <kind> -- <flags>` queues a pass as a job. `worker [--poll 15]` runs queued jobs (plus `check-drafts`, `redraft`) and the send tick on its own thread.
- `mailbox add|unpause`.
- `import-history FILE` loads Notion history into suppression.
- `walk [--tiles N]` scrapes and cleans the next uncovered tiles of the coverage table.
- `seed-coverage` fills the coverage table from `gtm/data/metros.csv`.
- `tz-backfill` sets `leads.tz` (free).
- `select` numbers batches of 100.
- `send` is a dry run unless `--confirm`.
- If the Gmail token is rejected, delete `.secrets/token_<mailbox>.json` and rerun on the Mac to re-auth.
- `label-sent [--confirm]` labels earlier sent threads "Cold Email".
- `queue-links [--limit N] [--harvest-budget 1.50] [--confirm]` finds the owner's LinkedIn URL for waiting Queue leads (Serper finds it, Harvest confirms, flat $0.004 per profile).
- `renumber-batch --from N --to M [--confirm]` moves selected leads (dry run by default).
- `bash deploy/deploy.sh gtm-worker us-west1-b` deploys committed HEAD to the VM. The worker runs there under systemd. Deploy only when the queue is idle (a deploy cancels a running job).
- `cd web && npm run dev` runs the UI locally (login: email link to the operator address).
- Check scripts for the UI (need the real database, run with autopilot paused):
  - `cd web && node --env-file=.env.local --env-file=../.env --import tsx scripts/verify.mts` checks write actions under RLS.
  - `verify_scrape.mts`, `verify_batches.mts` and `verify_metrics.mts` (same invocation) check those pages' queries and writes.
  - `uv run python scripts/verify_tiles.py` checks coverage tile names with the Geocoding API.
- Pure UI checks: `cd web && npx tsx scripts/metrics_unit.mts`, `metricsformat_unit.mts`, `home_unit.mts`, `replies_unit.mts` (also under `TZ=Asia/Karachi` and `TZ=America/Los_Angeles`). Run-now logic: `web/scripts/runnow_unit.mts`, `verify_runnow.mts`.

### Enrich flags
- `--limit`.
- `--named-only` (with `--retry-no-buyer`: only `no_buyer` leads whose owner is named; `cleaned` leads are still processed).
- `--finders` (default `site,search,research,prospeo`; `hunter` and `harvest` are opt-in).
- `--harvest-budget`, `--research-budget`.
- `--retry-no-buyer` (spends credits again; also processes cleaned leads).

### Sheet passes
- They read `sheet_id` from Settings. They are dry runs unless `--confirm`. They are also worker job kinds.
- `import-sheet [--tab T]`.
- `verify-sheet --batch ID [--limit N]`: 0.5 Hunter credit per email, bucket `hunter_import`, refuses without `--confirm`.
- `sheet-queue`: daily on the worker when `sheet_queue_on`. `sheet_queue_size` is how many leads wait on the Queue tab at once. It tops up only as you paste emails for waiting rows.
- `sheet-paint`: needs `sheet_writeback_on`. It also writes the OS-owned `os_status` column (sent, dropped, open) and runs daily after the queue. `sheet_queue_on` gates only the daily schedule, not a manual `enqueue sheet-queue --confirm`.
- `sheet-format [--confirm] [--tab T]` (CLI only) normalises colours, headers and conditional rules. Dry run by default. It verifies marks after writing.
- `--sheet-id ID` (import-sheet, sheet-format, sheet-queue, sheet-paint) rehearses on a copy without saving it. `import-sheet --confirm --sheet-id COPY` still writes real leads, so rehearse that as a dry run only.
- Order for a sheet batch: `import-sheet --confirm`, `clean`, `verify-sheet --confirm` (before enrich), `enrich`, `signals`, `select`.
- Gates still hard: the first colour paint, the first Queue-tab write, the `sheets-token` secret and the VM deploy. See `docs/runbooks/cloud-runner.md`.
- Migrations 0001 to 0025 are applied (psql via the Tokyo pooler; each new one needs the owner's yes; see `docs/HANDOFF.md` section 3).

### Autopilot
- Code `gtm/autopilot.py`, runs on the worker tick every loop, card on `/batches`.
- When `autopilot_on` it queues the existing passes one at a time (clean, verify-sheet, enrich, signals, select, draft, walk) until the current batch of 100 is full. It never approves or sends.
- `autopilot_limit_usd` (0 = no limit) is a soft run limit counted from `autopilot_started_at` (Start or Resume resets it). Daily caps still apply.
- A daily cap retries next UTC day. Credit out pauses until Resume.
- `batch_base` ({"3": 32}) counts leads already in a batch outside the OS (Notion Batch03).
- Rehearse with `uv run python scripts/rehearse_autopilot.py` (TEST_AP_ rows only).

### Walk and scrape
- Yield-aware walk: `walk_yield_order` (default on) makes `claim_tiles` prefer tiles in states with the best smoothed enriched rate (state rate from ALL leads; every third claim explores an unsampled state).
- `clean_category_strict` (default on) rejects name-only med spas as `low_yield_category`. Both off = old behaviour.
- `recover-zb [--limit N] [--confirm]` (`gtm/recover.py`, 2026-12-14): ZeroBounce second opinion on `no_buyer` leads with a named decision-maker and a non-role email that Hunter's rule rejected and nobody has checked. `valid` moves the lead to `enriched` with `email_source` `zb-recovered` (Metrics "Bounces by source" shows it apart); other verdicts are only saved. Dry run unless `--confirm`; 1 ZeroBounce credit per lead; bucket `zerobounce`. First run: 222 candidates, 89 recovered.
- `uv run python -m scripts.yield_report` prints yield per state, per scrape run and enriched per dollar by day.
- Email-finder pilot (Icypeas vs Anymail, 20 leads): `scripts/email_pilot.py sample|run --arm ...|score`. `run` and `score` spend credits, owner's yes first. Keys `ICYPEAS_API_KEY`, `ANYMAIL_API_KEY` in `.env`.
- `scrape_provider` is `apify` (default) or `serper`. Apify is the default; Serper Maps is the fallback only.
- `fetch_with_fallback` (`gtm/sitescrape.py`) tries Serper's scrape only. There is no Apify page fallback.

### Recontact (Plan 9; built, deployed, OFF by default)
- `backfill-contacts FILE [--sheet] [--confirm]` fills the `contact_history` ledger from the Notion export (`--sheet` adds the sheet-sent rows).
- `recontact [--limit N] [--confirm]` (also a worker kind and a Settings Preview/Apply block) creates round + 1 leads for released contacts.
- Both are dry runs unless `--confirm`. Tests and agents never run either with `--confirm` on the real database.
- Early release (Touch 1 spec 5.8): `release-early --source-ref REF [--confirm]` writes the clear, non-role ledger ids of that `source_ref` into setting `recontact_early_release`. `recontact --only-source-ref REF` limits a run to that source. A listed id skips the days test and the Hunter re-check only; every other rule still applies.
- The owner turns `recontact_on` on.
- `PYTHONPATH=. uv run python scripts/recontact_parity.py` (read-only, counts only) asserts the flag-off blocklists equal the pre-Plan-9 ones and prints what the flag would release.
- Gates in order: `docs/runbooks/cloud-runner.md`, Recontact.

### One-off
- `PYTHONPATH=. uv run python scripts/replace_old_touch1.py [--confirm]` puts unsent old-text Touch 1 drafts back to the fixed text. Already run with `--confirm` on 2026-11-30; do not run it again.

## UI
- Design system (2026-11-28, for a dyslexic operator): tokens and display settings in `web/app/globals.css` and `web/lib/display.ts` (cream theme, Atkinson Hyperlegible, text size, spacing, font and theme saved in the browser).
- Shared kit in `web/components/ui/` (README there). Plain-language words in `web/lib/labels.ts` and `web/lib/jobNames.ts`. Charts with `recharts`.
- New pages use the kit. No all-caps, no italics, status by shape plus word. Spec: `docs/superpowers/specs/2026-11-28-ui-usability-design.md`.
- Pages: Home `/`, Leads, Review, Drafts, Send, Outreach, Replies `/replies`, Metrics `/metrics` (`/dashboard` redirects), Batches `/batches` (batch status, Retry later for named no_buyer leads), Scrape `/scrape` (coverage, Run N tiles now, retry failed tiles), Google Sheet `/sheet` (switches, Preview/Apply for import and sync, Queue counts, colour write-back, recent sheet jobs; same `PreviewApply` guard and argv as Settings; logic `web/lib/sheet.ts`, checks `web/scripts/sheet_unit.mts` and `verify_sheet.mts`), Settings.
- Drafts page: sample-first review, edit in place, approve in bulk, Reset unapproved drafts to the fixed text. Send page: Today and Follow-ups tabs, Start sending, Pause. Edit drafts in the OS: the database text is what goes out.
- Run-now (Plan 8): Settings Sheet block, /batches intake row, /drafts "Draft an outreach batch" (`draft --batch-no N`, cross-source batch of 100) and /send "Draft follow-ups" enqueue jobs through `web/lib/actions.ts`.
  - Sheet passes use Preview (job without `--confirm`) then Apply (`enqueueApply`: needs a `done` preview with the same argv under 24 h old).
  - `enqueueGuarded` blocks a hand-typed `--confirm` for import-sheet, verify-sheet, sheet-queue and sheet-paint.
  - clean, signals, select, draft and followups have no dry run, so they get a confirm dialog.
  - Pure logic: `web/lib/runnow.ts`.
- Metrics (Plan 6, migration 0017): batches of 100 with rates, allocated cost per verified owner and per reply, history by day, week, month and quarter, angles, "By opener" (one row per opener and round; follows the Angles batch filter), "By receiving mail host" (from `leads.mail_host`), "Earlier batches (before the OS)" from the `contact_history` ledger.
- CI/CD: GitHub Actions `ci.yml` runs on every push and pull request (web type check and unit scripts through `web/scripts/ci-check.sh`; Python `pytest -m "not db"` with dummy env, no secrets, never the real database). `deploy-web.yml` deploys `web/` to Vercel (project `gtm-os-web`, domain os.kodoai.xyz) on a push to main that touches `web/`. The VM deploy stays manual. Runbook: `docs/runbooks/ci-cd.md`.

## Touch text
- Touch 1 is fixed text, no model call. Openers: `story` and `outcome` for new leads (about 50/50, `opener_for` hashes the lead id; `ARMS` in `gtm/draft.py`). `builder` is retired (2026-12-08) but stays valid on touches already tagged with it. Tag is stored in `touches.opener` and becomes `<opener>_edited` when the owner edits the body.
- Only the `conversion_recovery` vector has Touch 1 text. Other vectors are skipped and stay `selected` (marked `no_touch1_text`).
- Touch 2 is one question. Touch 3 is a plain goodbye with a question.
- No named clients and no "we've worked with" in any touch. `check_draft` blocks it (`past_work_claim`).
- Spec: `docs/superpowers/specs/2026-11-29-touch1-rewrite-design.md`. Rules text: `MedSpa/`. Design summary: `docs/strategy/email-strategy.md`.

## Sending (single source)
- Drafts live in the database (`touches` statuses: drafted, held, edited, approved, scheduled, sending, sent, cancelled). The Gmail draft is created only at send time; the database text is what goes out.
- `send_tick` (`gtm/send.py`) on the worker is the one sender. It runs every 60 s while the `sending_on` setting is on (Start sending / Pause on the Send page).
- Terminal `send --confirm` forces one tick: it schedules approved touches in the same spaced slots and sends only what is due. The worker sends the rest. Only `--confirm` reads replies first.
- Window: Mon-Fri 7:00-11:00 in the lead's local time (null tz = America/Chicago). Planned times are spaced 2 to 5 minutes apart per mailbox.
- Every sent thread gets the Gmail label "Cold Email" (best effort, needs `gmail.modify`).
- `send_anytime` setting and `send --confirm --anytime` skip the window: REHEARSAL ONLY, keep off.
- Sends within one time zone go lower-risk mail hosts first (`gtm/mailhost.py`).
- Ramp: first day allowance is setting `ramp_start` (0 = built-in 20), +3 per sending day, cap 40 per mailbox. `mailbox unpause` sets `ramp_from` and restarts the ramp; only then does a new `ramp_start` bite. The tick stamps today's allowance on the mailbox (`allowance_today`, `allowance_date`) and the Send page shows that stamp. There is no second formula.
- Holiday pause: settings `send_pause_from` and `send_pause_to` (inclusive ISO dates, Chicago day). Replies are still read; nothing is scheduled or sent. It does not restart the ramp.
- Microsoft cap: `cap_microsoft_day` (default 8, 0 = no limit) limits Touch 1 emails per day to leads on Microsoft mail hosts (scheduled, sending and sent today count; extras stay approved). Touch 2 and 3 are never limited.
- Auto-pause judges first emails only (Touch 1): the last 30 sent (`FIRST_EMAIL_WINDOW` in `gtm/send.py`) inside the 7-day window (or since `ramp_from`), at least `pause_min_sends` (30) of them, at least `pause_min_bounces` (3) bounced AND over `pause_bounce_rate` (3%). Follow-ups never count. Any complaint pauses. The Send page shows the first-email rate beside the all-email rate.
- Replies are read at most every 10 minutes per mailbox. A Gmail token or auth failure pauses that mailbox with a reason.
- Gmail runs on the Mac (interactive OAuth) and on the VM (token from Secret Manager; a headless worker never opens a browser).
- A reply or bounce stops that lead's remaining touches. A 5.7.1 (policy) bounce also writes a `policy-block` suppression row for the lead's domain (not for free-mail domains).
- `leads.mail_host` (google, microsoft, gateway, other, none) is saved at send time.
- Rehearsal and manual test rows use the prefix `REHEARSAL_` (never `TEST_`: db tests delete every `TEST_%` lead). Run one pytest process at a time (`mkdir /tmp/gtm-pytest.lock`). A session fixture sweeps empty test-named batches left by `new_batch`. Reply and send tests use a fixture mailbox, never the real one.

## Email checks (spec `docs/superpowers/specs/2026-12-10-bounce-rate-v2-design.md`)
- Hunter at enrich saves status, score and time on the lead (migration 0022). Since 2026-12-14 it also saves them on a `no_buyer` lead whose email failed the rule, so the failure reasons can be counted (only when the finder returned an email and an answer).
- `select` runs NeverBounce (`gtm/neverbounce.py`, key `NEVERBOUNCE_API_KEY`, cap `cap_neverbounce_day`), then ZeroBounce (`gtm/zerobounce.py`, keys `ZEROBOUNCE_API_KEY`, `_2`, cap `cap_zerobounce_day`, migration 0023). Each call logs 1 unit.
- Setting `zb_gate_mode`:
  - `shadow` (default): the old `nb_passes` rule decides. `valid` passes; `catchall` passes unless the mail host is a filter host (Proofpoint and similar); `unknown`, `invalid`, `disposable` do not. ZeroBounce is saved and logged only.
  - `enforce` (the owner flips it later): ZeroBounce `valid` AND NeverBounce not `invalid` or `disposable`.
  - Setting `nb_enabled` (default true, 2026-12-14): false means NeverBounce is never called (select and the pre-send re-check) and ZeroBounce alone decides: `valid` passes, a hard negative or any other verdict holds (`zb_<status>`; `email_stale` at the re-check). `zb_gate_mode` is ignored then. The owner is not renewing NeverBounce, so it switches itself: when a NeverBounce reply says 10 or fewer credits are left (`credits_info`), or a failed check says credits, `nb_switch` (`gtm/neverbounce.py`) sets `nb_enabled` false for good and prints a line in the job output. The owner can also flip it by hand.
  - A ZeroBounce hard negative (invalid, abuse, spamtrap, do_not_mail) blocks in both modes.
- If every check in a select fails (no key, outage) the job fails so autopilot shows errors.
- A Touch 1 parked more than 14 days (two weeks, owner 2026-12-14) (`PARKED_DAYS` in `gtm/send.py`) is checked again with ZeroBounce (then NeverBounce under the same mode rule while `nb_enabled` is true) before it sends. A pass resets the date. A fail holds it (`email_stale` or `zb_<status>`). An API error or spent cap leaves it scheduled.

## Rules
- `select` rejects owner emails at outlook.com, hotmail.com, live.com and msn.com (`consumer_microsoft`; lead stays signalled). Our test mail hit Junk 3 of 3. Microsoft 365 business domains are fine.
- Supabase Postgres is the only database. `gtm/config.py` is the only reader of the environment.
- Statuses: scraped, cleaned/rejected, enriched/no_buyer, signalled, selected, drafted, sent, replied, booked; side states bounced, suppressed, unsubscribed.
- US only. No day spas. Lead identity is Google place ID, unique globally.
- A signal needs a source URL and a date. Never invent one.
- Enriched means a named decision-maker (founder, owner, CEO or equivalent) with a verified email. Role addresses never qualify. The email must have verification `valid` and score >= 75 (`accept_all` fails). Failed leads stay `no_buyer` but keep a saved name for retries.
- LLM: Vertex Gemini primary, Groq fallback (`gtm/llm.py`), used by signals, owner research and replies. Drafting (Touch 1, 2, 3) is fixed text and calls no model. Replies use `gemini-3.1-flash-lite` (`complete_reply_json`, `gemini_lite_*` prices, unverified).
- Check `suppression` and "already contacted" before every draft and send.
- A bare decline reply ("not interested") is suppressed with reason `not-interested`. A wrongly suppressed lead is fixed in the database.
- Cadence is Day 0/3/7, no Touch 4.
- Footer values (`POSTAL_ADDRESS`, `AD_DISCLOSURE`, `OPT_OUT_LINE`) are empty by default: append if set, never invent, never block sending on empty.
- Every paid call writes a `cost_log` row. Never print or commit keys. The Supabase secret key is script-side only, never in the browser.
- Send is always a separate explicit action from draft.
- No paid top-up and no paid call that the owner has not said yes to.

## Recontact rule (Plan 9, spec `docs/superpowers/specs/2026-11-26-recontact-policy-design.md`, section 12 wins)
- Setting `recontact_on` is off by default. With it off, `select` reads blocklists exactly as before (the ledger is not queried).
- On, only suppression rows with reason exactly `notion-contacted` or `sheet-sent` can be lifted, and only by a clear ledger row: outcome `no_reply` or `auto_reply`, last send `recontact_days` (60) or more ago, round below `recontact_max_rounds` (3).
- Never recontacted: bounce, opt-out, not-interested, `do-not-contact`, `sheet-dropped`, any reply, booked, client, disqualified, an unknown reason, any row with missing or unparseable evidence.
- A released contact gets a NEW lead per round (`place_id` `recontact:<ledger id>`, `round` + 1, `history_id`). Old lead, touches and suppression rows are never edited.
- Re-verification spends Hunter from bucket `hunter_recontact` (`recontact_hunter_allowance_credits`, default 0 = cannot spend).
- The pass never approves or sends. Autopilot has no recontact stage. The new lead then goes through signals, select, Review, Draft and Send like any other.

## Settings that matter (all in `gtm/settings_store.py`; stored values are in `docs/STATE.md`)
- `sending_on`, `autopilot_on`, `walk_schedule_enabled`, `sheet_queue_on`, `sheet_writeback_on`, `recontact_on`, `send_anytime`, `zb_gate_mode`, `nb_enabled`, `scrape_provider`.
- Sending: `send_pause_from`, `send_pause_to`, `ramp_start`, `cap_microsoft_day` (set in the database; the Sending group is hidden on the Settings page).
- Daily caps: `cap_apify_usd_day`, `cap_serper_queries_day`, `cap_serper_maps_credits_day`, `cap_gemini_usd_day`, `cap_hunter_credits_day`, `cap_prospeo_credits_day`, `cap_harvest_usd_day`, `cap_neverbounce_day`, `cap_zerobounce_day`.
- `allow_paid_gemini` (off by default) is the only Gemini spend guard.
- Autopilot: `autopilot_limit_usd`, `autopilot_started_at`, `batch_base`.
- `sheet_queue_size`, `import_hunter_allowance_credits`.
- A missing or wrong-typed stored value falls back to the default. `web/lib/settings.ts` mirrors the defaults.
