# Bounce reduction (2026-12-09)

Status: draft for the owner's approval. Nothing is built.

## Why

Sending paused on 2026-12-09: 2 bounces in 52 sends (3.8%, limit 3%). Both addresses had passed Hunter as `valid`:

- `gbrent@liveoakdermatl.com`: Google mailbox that no longer existed. The email was found days before the send (stale).
- `mlassiter@arroswell.com`: behind a Proofpoint gateway, which accepts every address and rejects later. Hunter cannot see through it.

All OS Touch 1 sends so far: 81, 4 bounced (4.9%). By route: `search+hunter` 3 of 39, `site+hunter` 0 of 22, `research+hunter` 0 of 7, `prospeo` 1 of 4.

Goal: bounce rate near 1 to 2%. Perfect is not possible (mailboxes close, gateways hide).

## Non-goals

- No change to how owners are found.
- No tighter rules for the `search+hunter` route (idea 6, dropped by the owner: the second checker covers it).
- No UI work except one Metrics table (bounces by source), in Parent B.

## Work split

Two parents, each in its own git worktree and branch, each with sub-agents. Merge A first, then B. Both touch `gtm/send.py`, in different functions.

### Parent A: branch `bounce-send-guards` (items 1, 2, 3). No migration.

New file `gtm/mailhost.py` (one small module, shared by 2 and 3):

- `mail_host(domain) -> "google" | "microsoft" | "gateway" | "other" | "none"` from the MX records. Gateway = MX host matches Proofpoint, Mimecast, Barracuda, Cisco, Sophos and the like (the regex used in the 2026-12-09 analysis: ppe-hosted, pphosted, proofpoint, mimecast, barracuda, messagelabs, iphmx, trendmicro, forcepoint, sophos).
- Cached per process (`functools.lru_cache`). DNS through `dnspython` (`dns.resolver`), which is installed here as a transitive dependency but is not listed in `pyproject.toml`: the builder confirms it is also on the VM and lists it explicitly. A short timeout; any lookup error returns `"other"` (never blocks a send).
- `risk(domain) -> 0 | 1 | 2`: google or microsoft = 0, other = 1, gateway or none = 2.

Item 1, re-check parked emails (`gtm/send.py`, in `send_scheduled`, before the Gmail draft is created):

- Applies to Touch 1 only. A touch is "parked" when `scheduled_for` (the draft date) is more than 7 days before today.
- The re-check is a list of checkers and EVERY checker must pass (owner's call, 2026-12-09). Parent A builds the list with one checker: Hunter's verifier (`HunterPool.verify_email`, bucket `hunter`, 0.5 credit) and the existing buyer rule (valid and score at least 75). Parent B adds NeverBounce to the same list in a small final commit once its adapter exists (only `valid` passes). Whether a repeat check of an already-checked email is free on NeverBounce (the plan says duplicates are free) is not documented: the manual 2-email live test settles it.
- Pass: set `scheduled_for` to today (this is the "checked" marker, so no new column) and send as normal.
- Fail: touch goes to `held` with problem `email_stale`; counts as `held` in the tick result. The lead stays `drafted`.
- Out of credits or Hunter error: fail closed (do not send this tick, leave the touch scheduled).

Item 2, flag risky hosts: gateway or no-MX emails are never first in line (item 3) and appear in the tick result as `risky`. No hold in A. The hold comes from B's second checker. My call: no column, because the lookup is cached and free.

Item 3, send order (`schedule_approved`): add `risk(domain)` to the sort key after `-touch_no` (follow-ups still first, then lower risk first, then the existing window and approval order). One line plus the import.

Tests: a table-driven test for `mail_host`/`risk` with fake MX data; a test that an old parked touch is re-checked, passes and sends, fails and is held, and a fresh one is never re-checked; a test that the order puts google before gateway.

### Parent B: branch `bounce-verify-record` (items 4, 5, 7)

Item 4, save the checks. Migration `0022_verification_record.sql` (owner's yes first; psql through the Tokyo pooler):

- `leads.hunter_status text`, `leads.hunter_score int`, `leads.verified_at timestamptz`, `leads.nb_result text`, `leads.nb_flags text[]`, `leads.nb_checked_at timestamptz`. All nullable; no backfill.
- `run_enrich` (and the Queue and sheet verify paths that call `verify_lead`) write Hunter's status, score and `verified_at` with the lead patch. The candidate dicts already carry `verification_status` and `score`.

Item 5, second checker, NeverBounce (`gtm/neverbounce.py`, key `NEVERBOUNCE_API_KEY` read through `gtm/config.py`):

- `GET https://api.neverbounce.com/v4.2/single/check` with query `key`, `email` (URL-encoded), `credits_info=1`, `timeout=10`. Returns `result` (valid, invalid, disposable, catchall, unknown), `flags`, `execution_time`, and with `credits_info` the credits left.
- Where: in `run_select`, for each lead about to become `selected` (about 10 to 40 a day), after the existing checks. One call per lead; the result is saved with item 4's columns.
- Rule (my call): only `valid` passes. `invalid`, `disposable` and `catchall` leave the lead `signalled` with `reject_reason` `nb_<result>`. `unknown` and any error leave it `signalled` to be tried again on the next select. Fail closed.
- Every call writes a `cost_log` row (`provider` `neverbounce`, 1 unit). Daily cap setting `cap_neverbounce_day` (default 200) through the existing budget gate. Credits left are logged from `credits_info`.
- Fake HTTP in tests. One manual live check with 2 emails after the owner's yes (see Unknowns).

Item 7, pause rule (`gtm/send.py: should_pause`): pause when `sent >= pause_min_sends` and the rate is above the limit AND at least `pause_min_bounces` bounces (new setting, default 3), or on any complaint. Set `pause_min_sends` to 50. Settings come from `gtm/config.py`.

Metrics: one table "Bounces by source" on `/metrics` (sends, bounces, rate per `email_source` and per mail host class) from existing columns. Pure function plus unit check like `scrapingDays`.

## Unknowns (NeverBounce docs, read 2026-12-09)

The reference covers the single check endpoint, result codes and flags. It does not state the credit cost per check, rate limits, error status names, sandbox addresses, or how catch-all and gateway domains are treated. So:

- Parent B treats anything that is not HTTP 200 with `status` equal to `success` as an error (fail closed, retry later).
- First live use is a 2-email manual test, to see the real error and `credits_info` shapes. Owner says yes before it runs.

## Later (not in this work)

- NeverBounce plan extras: 200 AI-picked leads a month (useful only once the plan has enough data from us), webhooks, workflows and the bulk API. The owner may integrate these later.

## Rollout

1. Merge A, then B (the migration is applied by the owner before B is deployed).
2. Deploy to the VM only when the queue is idle.
3. Manual, not code: hold the 4 approved emails behind gateways and re-verify the approved `search+hunter` ones before unpausing. Unpausing is the owner's switch.

## Calls I made (for the owner to check)

- Parked means the draft date is more than 7 days old, Touch 1 only; a pass resets the date.
- Item 1: every checker must pass. A ships it with Hunter only; B adds NeverBounce to the list.
- Item 2 has no hold in A; the hold comes from NeverBounce in B.
- NeverBounce runs at `select`, and only `valid` passes.
- Pause: 50 sends and at least 3 bounces.
