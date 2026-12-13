Last checked: 2026-12-13

# State of the system (one page)

This is the only doc that holds live numbers. Every number below was read on 2026-12-13 from the database, the VM or the provider account. Do not copy these numbers into other docs. Re-read them and change the date.

## Leads by status (3,021 in all)
- no_buyer 1,309
- rejected 1,266
- sent 130
- drafted 97
- cleaned 79
- enriched 66
- signalled 42
- suppressed 15
- selected 11
- bounced 6

## Touches
- Touch 1 sent: 136 (first on 2026-12-01, last on 2026-12-12).
- Touch 1 approved and waiting to send: 89. Held: 6. Drafted: 2. Cancelled: 1.
- Touch 2 sent: 28. Touch 2 approved and waiting: 27.
- Touch 3 sent: 0. Touch 3 approved and waiting: 27.
- Touch 1 sent by opener: story 83, builder 44, outcome 9.
- Touch 1 sent by batch number: batch 3 has 54, batch 4 has 40, batch 5 has 42.
- Touch 1 sent per day: Dec 1: 12, Dec 2: 23, Dec 3: 19, Dec 4: 3, Dec 8: 17, Dec 9: 14, Dec 10: 22, Dec 11: 25, Dec 12: 1.

## First emails: bounces and replies
- First emails sent: 136. Bounced: 6. Rate: 4.4 percent.
- Of the last 30 first emails sent (the window the auto-pause uses): 0 bounced.
- Replies recorded in the database: 0. No lead has status replied, and no touch has an outcome other than bounce.
- Bounces by opener: story 3 of 83, builder 3 of 44, outcome 0 of 9.
- Bounces by receiving mail host (`leads.mail_host`, saved at send time):
  - google: 3 of 89
  - microsoft: 1 of 35
  - gateway: 1 of 4
  - none: 1 of 1
  - other: 0 of 7
- Suppression rows: 528. By reason: notion-contacted 405, sheet-dropped 45, sheet-sent 43, do-not-contact 23, bounce 6, notion-bounce 6. There is no policy-block row.
- Email checks saved on leads: ZeroBounce verdict on 6 leads (all valid). That fits shadow mode and the checks being new.

## Mailbox
- One mailbox: soban@kodoai.xyz. Enabled since 2026-11-10.
- Paused: no. Daily cap: 40. Ramp restarted from 2026-12-09.
- Allowance stamped today (2026-12-13): 32.
- Replies last read: 2026-12-13 18:10 UTC.
- One error seen: the send tick at 13:00 UTC on 2026-12-13 logged a Gmail 403 "quota exceeded, units per minute per user" while reading a reply thread. It looks like a one-off rate limit. Not investigated further.

## Settings that matter (stored value, else the default in `gtm/settings_store.py`)
- sending_on: on
- autopilot_on: on. State: "paused: daily cap". Limit: $45. Started 2026-12-12 16:54 UTC.
- walk_schedule_enabled: on. walk_tiles_per_run: 8.
- sheet_queue_on: on. sheet_queue_size: 1000. sheet_writeback_on: on.
- recontact_on: off.
- zb_gate_mode: shadow (not stored, so the default applies).
- send_anytime: off.
- Daily caps: serper queries 1500 (stored; a job on 2026-12-13 stopped at a cap of 800, so the stored value was changed after that), harvest $9, apify $2.90, hunter 290 credits, prospeo 14, gemini $10.
- Daily caps at the default: neverbounce 200, zerobounce 300.
- Unverified: why the Serper cap read 800 in the 01:27 UTC job and 1500 now.

## Migrations
- 0001 to 0024 are applied. Checked from the columns and data: `nb_result` and the 0022 columns, `zb_status` (0023), `mail_host` (0024), and touches tagged `outcome` (0021).

## VM (gtm-worker, us-west1-b)
- Service gtm-worker: active. Running since 2026-12-12 18:01 UTC.
- Python 3.14.10.
- The deployed files in `gtm/` and `deploy/` match git HEAD 919bea3 byte for byte (compared by checksum). The VM has one extra file, fetch_secrets.sh in the deploy folder, that git does not have.
- Secrets in Secret Manager: 24.

## Provider balances (read-only account calls, 2026-12-13)
- Hunter (4 keys): key 1 used 50 of 50 (resets 2027-01-02). Key 2 used 50 of 50 (resets 2026-12-15). Key 3 is plan Starter, used 395 of 2,000 (resets 2027-01-03). Key 4 used 32 of 50 (resets 2027-01-06).
- Serper (4 keys): key 1 balance 48,333. Keys 2, 3 and 4 are at 0 or below.
- ZeroBounce: key 1 has 1,832 credits. Key 2 has 2.
- NeverBounce: 471 paid credits left.
- Harvest: balance $14.49.
- Apify, monthly allowance left: key 1 $1.76, key 2 $1.76, key 3 $4.08. Key 4 gives no answer (see PARKED.md).

## Google Sheet tabs
- Utah, Newyork, Texas: the owner's lead tabs. Newyork and Texas have the OS-written `os_status` column. Utah does not.
- Queue: 242 rows under the header. Columns: business, owner_name, domain, linkedin_search, email, status, lead_id.
- LinkedIn outreach: 10 rows under the header. The plan in PLAN.md says 60. Columns include owner name, title, company, city, state, LinkedIn URL, last activity, posts in last 90 days, why picked, Contacted, Replied, Notes.

## Recent worker jobs (last 12 read)
- The last job types seen: draft (done 17:39 UTC), sheet-paint (done 14:00), sheet-queue (done 13:00), walk (done 13:00, 8 tiles, 117 new leads), enrich runs (done) and one enrich stopped by the Serper daily cap.
- All jobs ever: done 339, failed 39, paused_budget 18, cancelled 1.
