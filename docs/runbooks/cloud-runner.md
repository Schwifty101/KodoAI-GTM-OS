Last checked: 2026-12-17 (VM spec, Python, worker state and walk schedule re-read; older dated facts below were not re-checked)

# Runbook: cloud runner (Plan 2)

Facts verified 2026-11-12 unless marked otherwise (VM spec and Python re-read 2026-12-17: e2-micro, 30 GB, Debian 12, Python 3.14.10, 969 MB RAM, VM running, gtm-worker active). The worker runs on a GCP VM; the UI stays local.

## What exists

| Item | Value |
|---|---|
| Project | `gen-lang-client-0603350481` (full pay-as-you-go; upgraded before the trial end 2027-02-09) |
| VM | `gtm-worker`, e2-micro, `us-west1-b`, Debian 12, 30 GB pd-standard, public IP |
| Service account | `gtm-worker@gen-lang-client-0603350481.iam.gserviceaccount.com`, `roles/secretmanager.secretAccessor` (project level) |
| APIs | compute, secretmanager, cloudbilling (only to read prices; may be disabled), iap (pre-existing) |
| Unit | systemd `gtm-worker`; `Restart=always` |
| Secrets | 15 in Secret Manager, named as the env vars (SUPABASE_URL, SUPABASE_SECRET_KEY, GROQ_API_KEY, GEMINI_AGENT_PLATFORM_API_KEY, SERP_API_KEY, PROSPEO_API_KEY, APIFY_API_KEY, APIFY_API_KEY_2, SUPABASE_PUBLISHABLE_KEY, HARVEST_API_KEY, HUNTER_API_KEY .. _4), plus `gmail-token` |
| Loader | `deploy/fetch_secrets.py` (one Python process: metadata server + Secret Manager REST) writes `/run/gtm/env` at each start. The first loader called gcloud once per secret and exceeded the 90 s start timeout on the e2-micro (found in the kill drill) |
| Config | `SIGNAL_MAX_AGE_DAYS=90` via systemd drop-in `/etc/systemd/system/gtm-worker.service.d/signals.conf` (written by `deploy/bootstrap.sh`) |
| Layout | `/opt/gtm` root-owned; user `gtm` owns only `.venv .cache .python .secrets` |
| Python | 3.14.10 on the VM (pinned by `UV_PYTHON=3.14` in `deploy/deploy.sh`), same minor as the Mac |
| gcloud (Mac) | 593.0.0 via Homebrew, logged in as the owner account |

VM deploy note (2026-12-17): the VM runs committed HEAD aafbd0c (deployed 2026-12-17 05:53 UTC; the holiday pause code is on it). It does not have the uncommitted `ramp_start`, `cap_microsoft_day` and consumer Outlook skip changes until they are committed and `bash deploy/deploy.sh gtm-worker us-west1-b` is run with the queue idle.

Migration 0009 (`jobs.heartbeat_at`) is applied. A running job beats; a job with no heartbeat for 5 minutes is requeued. This replaces the 60-minute stale rule, so more than one worker is now safe.

## Cost

| Item | Cost |
|---|---|
| e2-micro, 30 GB standard disk, 1 GB North America egress | Free tier (docs page): 1 e2-micro per month in us-west1/us-central1/us-east1. No end date; Google may change it with 30 days notice |
| External IPv4 | $0.005/hour (Cloud Billing catalog) = about $3.65/month, about 1,000 PKR. The free tier does not cover it |
| Secret Manager, 15 secrets | about $0.6/month (**unverified** price) |
| Gemini | Pay-as-you-go now. `allow_paid_gemini` (Settings, off by default) is the only spend guard |

Budget alert "GTM OS monthly" (billing account 01F2D5-227412-E5D58D, filtered to this project): $20 USD, alerts at 50, 90 and 100 percent, created 2026-11-12 with `gcloud billing budgets create`. Alerts warn; they do not cap spend.

## Deploy (Mac, repo root)

```
bash deploy/deploy.sh gtm-worker us-west1-b
```

Ships committed `HEAD` only (`git archive`); the tree must be clean. Syncs deps, installs the unit, restarts the worker.

**Deploy only when the queue is idle.** The restart cancels a running job (`cancelled`, not requeued). `deploy/bootstrap.sh` was run once at setup; do not re-run it.

## Logs

```
gcloud compute ssh gtm-worker --zone us-west1-b
sudo journalctl -u gtm-worker -f
```

## Stop / start

```
sudo systemctl stop gtm-worker     # stop (a running job is cancelled)
sudo systemctl start gtm-worker
systemctl is-active gtm-worker
```

Or stop the whole VM from the Mac: `gcloud compute instances stop gtm-worker --zone us-west1-b` (a stopped VM may still bill for its disk and external IP, **unverified**).

## Rotate a key

```
printf %s "NEW_VALUE" | gcloud secrets versions add NAME --data-file=- --project gen-lang-client-0603350481
sudo systemctl restart gtm-worker    # on the VM; reloads /run/gtm/env
```

Update the local `.env` too. Never print or commit keys.

## Reboot behaviour

The unit is enabled, and `/run/gtm/env` is rebuilt from Secret Manager on every start, so a reboot needs no action. Verified: `kill -9` recovery within 30 s; a VM reset recovered on its own; a killed job is requeued after 5 minutes without a heartbeat.

## Verified live

- Smoke test: a `send` job drained and failed with "cannot be run by the worker" (as designed).
- Latency to the Tokyo database: median 162 ms from the VM, 230 ms from the Mac.

## Tearing down

```
gcloud compute instances delete gtm-worker --zone us-west1-b --project gen-lang-client-0603350481
gcloud secrets delete NAME --project gen-lang-client-0603350481    # each of the 16 secrets
```

Then delete the `gtm-worker` service account if unused. Queued jobs stay in the database and wait for any worker (the Mac works: `uv run python -m gtm.cli worker`).

## Sheet passes (Plan 5; built, not run live)

- Gates, in order: the owner sets `sheet_id`; the first real write to the sheet (`sheet-queue --confirm`, `sheet-paint --confirm`) happens only after the owner has seen the dry-run preview and said yes. `import-sheet` and `verify-sheet` also stay dry-run/refused until `--confirm`; `verify-sheet` spends 0.5 Hunter credit per email.
- Consent on the Mac: run any sheet command once (for example `uv run python -m gtm.cli import-sheet`, a dry run), sign in in the browser; the token lands in `.secrets/token_sheets.json`.
- Token to the VM: `gcloud secrets create sheets-token --data-file=.secrets/token_sheets.json --project gen-lang-client-0603350481` (new versions with `gcloud secrets versions add sheets-token --data-file=...`), `deploy/fetch_secrets.py` fetches the optional `sheets-token` secret and writes `token_sheets.json`, so creating the secret is enough; `deploy/secrets.txt` (the plain secrets list) needs no entry for it. A headless worker never opens a browser.
- Morning queue: with setting `sheet_queue_on` true the worker enqueues one `sheet-queue --confirm` job per UTC day once the hour passes `sheet_queue_hour_utc`. Only the schedule is gated by `sheet_queue_on`: a manual `enqueue sheet-queue --confirm` ignores it. `sheet-paint` is gated by `sheet_writeback_on` (it exits before building the Sheets service when off). Leave both off until the gates above are cleared.

## Recontact (Plan 9; built, deployed, OFF)

Rules and commands: `CLAUDE.md`, "Recontact". Migrations through 0025 are applied (STATE.md). Gates that still need the owner's yes, in order:

1. `backfill-contacts FILE --sheet` as a dry run, read the counts, then `--confirm`.
2. `PYTHONPATH=. uv run python scripts/recontact_parity.py` (read-only): parity must hold.
3. Owner sets `recontact_on` and `recontact_hunter_allowance_credits` (default 0 = cannot spend).
4. `recontact --limit N` Preview, then Apply on a small N. Then Review, Draft and Send, each a separate action.

Tests and verify scripts never run `recontact --confirm` or `backfill-contacts --confirm` on the real database.

## Open items

- Verified 2026-11-12: a real `clean` job on the Houston batch ran to `done` on the VM.
- Verified 2026-11-13: one live `walk` tile (Manhattan, 80 places) ran to `done` on the VM.
- Measured 2026-11-15: enrich of 3 real leads and signals of 1 on the VM: peak worker 118 MB cgroup / 124 MB RSS, at least 560 MB free, swap 91 MB or less, no OOM (3-5 s sampling). Still unmeasured: a full batch of 100 on enrich/signals.
- Verified 2026-11-15: Gmail send from the VM (token from Secret Manager, draft job, scheduler send, reply and bounce read).
- The daily walk schedule is ON (`walk_schedule_enabled` true, read 2026-12-17; the owner turned it on 2026-12-01). Scheduled walk jobs have run on the VM unattended; the latest, 2026-12-17 03:03 UTC, ended `paused_budget` (daily cap). Apify credit comes from the free monthly allowances; see `docs/STATE.md`.
- The daily Apify cap ($2 default) needs a temporary raise for spikes only; restore it afterwards (delete the stored row).
- If the VM's Python ever changes: empty `/opt/gtm/.venv` as `gtm` over ssh first, then redeploy (uv cannot remove it; `/opt/gtm` is root-owned).
- Plan 3b pages `/scrape` and `/batches` checked in a browser on os.kodoai.xyz on 2026-12-17 (read-only; see the notes under each checklist).

## Manual browser checks for Plan 3b

Checked 2026-12-17 (read-only, signed in): `/scrape` items 1 to 5 pass (215 of 1,285 tiles, bar 16.73 percent, Manhattan done 80 places 71 new leads, the tiles box rejects 0 and 21 and disables the button; items 6 to 9 write or spend, not run). `/batches` batch rows match the database (batches 3 to 8, drafted, sent and skipped counts); Retry later buttons with 0 leads are disabled; the enabled-button confirm text and the old Houston checks were not run. Notes: the Run button stays disabled while a `paused_budget` walk job exists (two are open, 2026-12-15 and 2026-12-17), by design but the text says "queued or running"; batch 4 shows "101 of 100 numbered" in its header and "100 of 100" in the body (101 leads carry batch 4).

Scrape page (`/scrape`):
1. Loads and shows the schedule state (the schedule is on since 2026-12-01).
2. Totals equal `select status, count(*) from coverage group by status`.
3. Progress bar width = done / total.
4. Manhattan expands to 1 done saturated tile with 80 places and 71 new leads.
5. Tiles box rejects 0 and 21.
6. `cap_apify_usd_day=0` shows blocked and disables Run (restore afterwards).
7. "Run N tiles now" enqueues exactly one walk job (spends Apify money: only with the owner's yes).
8. `walk_tiles_per_run` saves 4 and back; empty `walk_queries` and hour 24 are rejected.
9. A hand-inserted failed TEST tile appears under Failed tiles and Retry turns it pending; the metro filter works.

Batches page (`/batches`):
1. n of 100 with the newest batch "open".
2. Status columns sum to the lead count.
3. Houston's 8 selected match `/review`; scrape runs agree with `/metrics`.
4. Retry later card shows Hunter and Prospeo today/cap; named count for Houston (plan expects 2: unverified).
5. Retry button is disabled when named = 0; an enabled button shows the credit-spend confirm text. Cancel unless a real paid job is wanted.
