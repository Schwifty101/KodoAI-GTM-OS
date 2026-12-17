Last checked: 2026-12-17

# HANDOFF: reference for the KodoAI GTM OS

This doc is reference only. It has no status and no live numbers.
- Current state and numbers: [STATE.md](STATE.md)
- What we are doing next: [PLAN.md](PLAN.md)
- Parked items: [PARKED.md](PARKED.md)
- Rules and commands: `CLAUDE.md`
- The old HANDOFF (status blocks, dated session notes, rulings) is kept word for word in [history/handoff-2026-11-to-12.md](history/handoff-2026-11-to-12.md) and [history/rulings.md](history/rulings.md).

Items marked "not re-checked" were copied from the old HANDOFF and I did not verify them on 2026-12-13.

## 1. What this is
- A personal GTM OS for med spa cold email, for one operator (Soban, founder of KodoAI).
- Pipeline: scrape US med spas from Google Maps (Apify), clean (plain rules), enrich to a named decision-maker with a verified email, judge signals from the lead's own website, select, owner approves in the UI, draft (fixed text, stored in the database), send, read replies and bounces, metrics.
- Supabase Postgres is the only database. A local Next.js UI (also live at os.kodoai.xyz, see PARKED.md item 16).
- Spec: `docs/superpowers/specs/2026-11-09-kodoai-gtm-os-design.md`. Index of all specs and plans: [superpowers/INDEX.md](superpowers/INDEX.md).

## 2. First 10 minutes
Needs macOS, `uv`, Node and npm, a filled `.env` at the repo root (git-ignored; never print it), `web/.env.local`, and `.secrets/` (git-ignored; Google OAuth client and tokens).

```
cd "/Users/sobanahmad/Work/KodoAI/Sales & Outreach/KodoAI-GTM-OS"
uv sync
uv run pytest -q -m "not db"         # no database
uv run pytest -q                     # also hits the REAL Supabase project: one pytest process at a time
cd web && npm install && npm run dev # UI on http://localhost:3000, login = emailed link
cd web && npx tsc --noEmit           # type check
uv run python -m gtm.cli --help      # every pass
```

- Env variable names (never values): `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (script-side only), `APIFY_API_KEY` (and `_2` and so on), `HUNTER_API_KEY` (and numbered), `SERP_API_KEY` (and numbered, with `SERP_PROVIDER=serper`), `GROQ_API_KEY`, `GEMINI_AGENT_PLATFORM_API_KEY`, `PROSPEO_API_KEY`, `HARVEST_API_KEY`, `NEVERBOUNCE_API_KEY`, `ZEROBOUNCE_API_KEY` (and `_2`), `GOOGLE_OAUTH_CLIENT_FILE`, `GOOGLE_MAPS_API_KEY` (`scripts/verify_tiles.py` only), `ICYPEAS_API_KEY` and `ANYMAIL_API_KEY` (`scripts/email_pilot.py` only), `DAILY_CAP`, `RAMP_START`, `RAMP_STEP`, `PAUSE_BOUNCE_RATE`, `PAUSE_MIN_SENDS`, `PAUSE_MIN_BOUNCES`, `SIGNAL_MAX_AGE_DAYS`, `POSTAL_ADDRESS`, `AD_DISCLOSURE`, `OPT_OUT_LINE`. This list comes from `gtm/config.py` (checked 2026-12-13).
- Only `gtm/config.py` reads the environment. `.env.example` does not list the NeverBounce and ZeroBounce names yet.
- On the VM, `SIGNAL_MAX_AGE_DAYS=90` is set in `/etc/systemd/system/gtm-worker.service.d/signals.conf` (checked 2026-12-13).

## 3. Architecture and file map
All Python runs as `uv run python -m gtm.cli <pass>` from the repo root. Lead identity is the Google place ID, unique globally. The model only judges or phrases. Rules and code gate. Role of each file (taken from its own docstring, 2026-12-13):

### Pipeline passes
- `gtm/scrape.py`, `gtm/apify.py`, `gtm/serper_maps.py`, `gtm/coverage.py`, `gtm/tz.py`, `gtm/data/metros.csv`: scrape, tiles, coverage walk, time zones. `gtm/places.py` is parked and unused.
- `gtm/clean.py`, `gtm/data/chains.txt`: plain-rule cleaning, no model.
- `gtm/enrich.py`, `gtm/buyer.py`, `gtm/sitescrape.py`, `gtm/owner_search.py`, `gtm/researcher.py`, `gtm/prospeo.py`, `gtm/harvest.py`, `gtm/hunter.py`, `gtm/search.py`: find the owner and a verified email.
- `gtm/signals.py`, `gtm/data/signal_prompt.md`: judge the lead's own site.
- `gtm/select.py`, `gtm/batches.py`, `gtm/neverbounce.py`, `gtm/zerobounce.py`, `gtm/mailhost.py`: pick who is emailable, number batches of 100, run the two email checks, classify the mail host.
- `gtm/draft.py`, `gtm/draftcheck.py`, `gtm/redraft.py`, `gtm/mailboxes.py`: fixed-text drafts, mechanical checks, re-checks and resets.
- `gtm/send.py`, `gtm/gmail.py`, `gtm/label_sent.py`: the one sender, Gmail access, the "Cold Email" label.
- `gtm/replies.py`: reply and bounce reading, opt-outs, policy-block suppression.
- `gtm/recontact.py`, `gtm/recontact_pass.py`, `gtm/contact_backfill.py`, `gtm/import_history.py`: recontact policy and the history ledger.
- `gtm/sheet*.py`, `gtm/queue_links.py`: the Google Sheet import, queue, paint and format.

### Operating layer
- `gtm/config.py`, `gtm/settings_store.py`, `gtm/budget.py`, `gtm/costs.py`, `gtm/db.py`, `gtm/status.py`: settings, caps, cost log, database client (`fetch_all` pages past the 1000-row API cap), the `Status` enum.
- `gtm/jobs.py`, `gtm/worker.py`, `gtm/schedule.py`, `gtm/autopilot.py`, `gtm/cli.py`: job queue, worker (also runs `send_tick` on its own thread), daily schedule, autopilot, command line.
- `gtm/llm.py`: Vertex Gemini first, Groq fallback.
- `deploy/`: VM bootstrap, `deploy.sh`, `fetch_secrets.py`, the systemd unit, `secrets.txt`. See [runbooks/cloud-runner.md](runbooks/cloud-runner.md).
- `scripts/`: one-off spikes, pilots and checks. Not part of the app.
- `tests/`: one `test_*.py` per module, with `support.py` and `conftest.py`. Tests marked `db` hit the real Supabase project.

### Web (`web/`)
- Pages in `web/app/`: `/` Home, `/leads`, `/review`, `/drafts`, `/send`, `/outreach`, `/replies`, `/metrics` (`/dashboard` redirects to it), `/batches`, `/scrape`, `/settings`, `/login`.
- Logic in `web/lib/` (pure logic is checked by `web/scripts/*_unit.mts`), shared kit in `web/components/ui/` (README there).
- `web/lib/settings.ts` mirrors the `DEFAULTS` in `gtm/settings_store.py`; `web/scripts/verify.mts` compares them.
- Verify scripts need the real database: `verify.mts`, `verify_scrape.mts`, `verify_batches.mts`, `verify_metrics.mts`, `verify_runnow.mts`, `verify_autopilot.mts`, `rls_intruder.mts`. Run them with autopilot paused.

### Migrations (`supabase/migrations/`)
- 0001 to 0025 exist. What is applied: STATE.md. Each new one needs the owner's yes. Apply with psql through the Tokyo pooler (host `aws-0-ap-northeast-1.pooler.supabase.com`, port 5432, user `postgres.<project ref>`, password from `SUPABASE_DB_PASSWORD`, `psql -v ON_ERROR_STOP=1 -f FILE`). The direct database host did not resolve (note from 2026-11, not re-checked).
- 0001 to 0012: base tables, columns, RLS, views, jobs and settings, `claim_job`, coverage, batch numbers.
- 0013 and 0014: draft and send columns (`ramp_from`, `replies_checked_at`), mailbox allowance (`allowance_today`, `allowance_date`).
- 0015: `sheet_rows`, `leads.owner_linkedin`. 0016: unique open job index. 0017: metrics events. 0018: `contact_history`. 0019: `touches.opener`. 0020: dropped `batches.draft_instruction`.
- 0021: opener tag `outcome`. 0022: Hunter and NeverBounce results on the lead. 0023: ZeroBounce result on the lead. 0024: `leads.mail_host`. 0025: `touches.bounce_kind` (address or policy).

## 4. Data model and statuses
- Tables (all with row level security for the operator only): `batches`, `leads`, `touches`, `mailboxes`, `suppression`, `cost_log`, `jobs`, `settings`, `coverage`, `sheet_rows`, `contact_history`. Views: `batch_metrics`, `batch_no_spend`, `cost_daily`, `spend_summary`.
- Lead statuses (`gtm/status.py`): scraped, cleaned, rejected, enriched, no_buyer, signalled, selected, drafted, sent, replied, booked, bounced, suppressed, unsubscribed.
- Columns that matter, read from the live tables on 2026-12-13:
  - `leads`: place_id, name, website, domain, owner_name, owner_title, owner_email, owner_linkedin, email_verified, hunter_status, hunter_score, nb_result, zb_status, zb_sub_status, mail_host, signal, vector, signal_led, approved, status, reject_reason, select_reason, mailbox_id, batch_id, batch_no, tz, round, history_id, booked_at. There is no `updated_at`.
  - `touches`: lead_id, touch_no, status, opener, subject, body, objective, problems, scheduled_for, send_at, sent_at, outcome, bounce_kind, outcome_at, gmail_draft_id, gmail_thread_id, approved_at. There is no `created_at`. Unique on lead and touch number.
  - `suppression`: email, domain, reason (seen reasons: notion-contacted, sheet-dropped, sheet-sent, do-not-contact, bounce, notion-bounce; also `not-interested`, `opt-out reply` and `policy-block` are written by the code). One row blocks the whole company.
  - `jobs`: kind, status, payload, result, error, attempts. Results are in `result`; there is no `output` column.
  - `mailboxes`: address, daily_cap, enabled_on, paused, paused_reason, ramp_from, allowance_today, allowance_date, replies_checked_at.

## 5. How each pass is run
Commands and flags: CLAUDE.md. Cost facts:
- `scrape` spends Apify credit. It creates a batch and inserts new leads as `scraped`. Known place IDs are never touched.
- `enrich` spends Hunter and Prospeo credits, Serper queries and Gemini tokens. Use `--limit` first. A capped job ends `paused_budget`.
- `signals` uses Gemini tokens (Groq fallback). It refuses if `SIGNAL_MAX_AGE_DAYS` is unset. `clean` is free.
- `select` runs the NeverBounce and ZeroBounce checks (paid, capped per day).
- `draft` and `followups` store drafts in the database with no model call. The Gmail draft is created at send time.
- `replies` reads Gmail and writes opt-outs, bare declines (`not-interested`) and policy blocks to `suppression`. Positives are only flagged.
- `import-history FILE` lines: `email|website|status|reply type|DNC`. Idempotent.
- Notion history is a snapshot. Re-import before a new batch if sends happened in Notion.

### 5a. Enrich in detail
- Buyer rule: a named decision-maker (founder, owner, CEO, president, COO, executive director; MedSpa section 3) with an email whose verification is `valid` and score at least 75. `accept_all` fails. A role address never qualifies.
- Finders, in order, stop at the first verified buyer: `site`, `search`, `research`, `prospeo`. `hunter` (Domain Search) and `harvest` are opt-in with `--finders`.
- `research` code guard: the name must appear in fetched text, the text must be about this business, a decision-maker title or "founded by" must be near the name, first and last name are required, directory pages are rejected.
- A failed lead keeps its best named decision-maker (status `no_buyer`, `email_verified` false). Retries reuse it.

## 6. Owner decisions in force
- US only. No day spas. No Canada.
- Decision-maker means founder, owner, CEO or equivalent. No role addresses. Franchise-local, assistant, former and retired titles are excluded.
- Opt-outs are found in replies and honoured automatically.
- Footer values (`POSTAL_ADDRESS`, `AD_DISCLOSURE`, `OPT_OUT_LINE`) are empty on purpose. Code appends them if set, never invents them, never blocks on empty.
- Send is always a separate step from draft.
- Batches of 100 verified selected owners.
- Budget: 25,000 to 30,000 PKR a month (hard). Google credit ends 2027-02-09 (settings `credit_end_date`).
- No paid top-up without the owner's yes. Hunter plan: key 3 is on the Starter plan (STATE.md).
- Apify is the default scrape provider. Serper Maps is the fallback only. Google Places data is not stored.
- Target rate: first-email bounce at or under 3 percent.
- Older decisions and the 2026-11 assistant rulings: [history/rulings.md](history/rulings.md).

## 7. Measured numbers (sources in `docs/spikes/`, see [spikes/README.md](spikes/README.md))
These are measurements from 2026-11 and are not re-measured. Prices and plans change.
- Apify: about $0.004 a place, +$0.001 with the website filter, minimum per-run cap $0.50 ([apify.md](spikes/apify.md)).
- Cleaning keeps about 63 percent ([apify.md](spikes/apify.md), [funnel.md](spikes/funnel.md), superseded in part).
- Hunter: 1 credit per Domain Search with results, Email Finder 1 only if found; 9 percent of 45 domains gave a verified decision-maker ([hunter.md](spikes/hunter.md)).
- Owner names: site scrape 11 percent, Serper plus Groq 53 percent ([owner_lever.md](spikes/owner_lever.md)). Other routes: [owner_routes.md](spikes/owner_routes.md).
- Signals from the site alone: 0 of 6 dated current signals ([signals_dry_run.md](spikes/signals_dry_run.md)).
- Gmail limits: Workspace paid 2,000 a day per user; our plan type is not confirmed ([gmail.md](spikes/gmail.md)).
- Groq `gpt-oss-120b` limit 8K tokens a minute ([llm.md](spikes/llm.md), superseded as primary).
- Tile tuning for the walk: [tile_tuning.md](spikes/tile_tuning.md). Sending history before the OS: [sending_history.md](spikes/sending_history.md).
- LLM today: Vertex Gemini `gemini-3.5-flash` primary, replies use `gemini-3.1-flash-lite`, Groq `gpt-oss-120b` fallback. The lite model id and prices are unverified.

## 8. Safety rules
- Rules: CLAUDE.md, Rules.
- Never wipe real suppression rows: db tests clean up only their own rows (`tests/support.py purge_test_suppression`).
- Rehearsal rows use the prefix `REHEARSAL_`, never `TEST_`. DB tests delete every `TEST_%` lead.
- Run one pytest process at a time (`mkdir /tmp/gtm-pytest.lock`).
- Replies are read before the send tick, so a "stop" on Day 2 blocks Day 3.
- Shared booking platforms and free-mail domains are never domain-suppressed.
- A wrongly suppressed lead is fixed in the database only.
- A deploy cancels a running job: deploy only when the queue is idle.

## 9. Open items
Moved: what we are doing is in [PLAN.md](PLAN.md); parked and on-hold items are in [PARKED.md](PARKED.md).

## 10. Gotchas
- PostgREST bulk inserts need identical keys on every row. The API caps reads at 1000 rows: use `gtm.db.fetch_all`.
- `.gitignore` has a catch-all `.*` and `*.csv`: new dotfiles are ignored unless tracked. `tests/test_packaging.py` guards `gtm/data/`.
- `uv run` must run from the repo root.
- `.env` holds old leftovers and unused provider keys. `config.py` ignores them.
- Draft needs `selected` and `approved=true`. Selecting alone drafts nothing.
- Follow-ups are held, not cancelled, if another lead at the same company was already emailed.
- Postal address, ad disclosure and opt-out line are blank on purpose.
- A wrong owner name is the main enrich risk. Never trust a model-reported name without the code guard.
- Do not feed the full MedSpa Touch 1 prompt to a model (26 KB; Groq's 8K tokens a minute is its real limit).
- macOS `sed -i ''` needs the empty quotes.
- Local noise files `web/tsconfig.tsbuildinfo` and `web/next-env.d.ts`: ignore.
- Known small bugs and deferred minors: see the old list in [history/handoff-2026-11-to-12.md](history/handoff-2026-11-to-12.md), section (g). Not re-checked.

## 11. Where the owner's outreach rules live
`MedSpa/` is the source of truth for email content. The code carries a condensed or mechanical copy: `gtm/data/signal_prompt.md`, `check_draft`, and the fixed Touch 1 text in `gtm/draft.py`. The owner's chat instructions win over `MedSpa/` where they conflict (US only, no day spas).

- `MedSpa/Med-Spa-Touch-1-Research-Master-Prompt.md`: ICP gates, buyers (section 3), signal evidence and vectors (sections 4 and 5), Touch 1.
- `MedSpa/Med-Spa-Follow-Up-Master-Prompt.md`: Touch 2 and Touch 3.
- `MedSpa/medspa-three-touch-playbook.md`: sequence logic.
- `MedSpa/KodoAI-Cold-Outreach-Writing-Rules.md`: mechanical writing rules, Touch 1 openers, confirmed facts. Source for `check_draft`.
- `MedSpa/KodoAI-Med-Spa-ChatGPT-Operating-Guide.md`: map of the above (written for the ChatGPT workflow, which the owner stopped using on 2026-12-14).
- `MedSpa/MedSpa-Project-Memory.md`: standing decisions.
- Notion tracker (history log and duplicate source for Batches 01 to 03): https://app.notion.com/p/Med-Spa-Cold-Email-Tracker-462cc5546c5082b3bab2818d126b4029
- MedSpa gives no recency window for a current signal. `SIGNAL_MAX_AGE_DAYS=90` is in force on the VM.
- Known stale lines in these files: [PARKED.md](PARKED.md), item 18.
