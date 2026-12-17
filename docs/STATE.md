Last checked: 2026-12-17

# State of the system (one page)

This is the only doc that holds live numbers. Numbers were read from the database, the VM or the provider account. Leads by status, Touches, First emails, Mailbox, Settings and Migrations were re-read on 2026-12-17. Suppression, email checks, VM, Serper, ZeroBounce and NeverBounce were re-read on 2026-12-17. Hunter, Harvest and Apify balances are still from 2026-12-14. Do not copy these numbers into other docs. Re-read them and change the date.

## Web pages
- 2026-12-15: `/sheet` page added (sheet switches, import and sync, Queue counts, colours, recent sheet jobs). Committed (4c5adaf, nav fix 0cd4caf). Live on Vercel (owner confirmed 2026-12-17).

## Leads by status (4,546 in all, read 2026-12-17)
- rejected 1,977
- no_buyer 1,958
- drafted 312
- sent 137
- signalled 72
- cleaned 32
- selected 27
- suppressed 25
- bounced 6
- Enriched is not a separate count any more: the earlier 144 enriched leads (77 `zb-recovered`, see below) have moved on since 2026-12-14; not re-counted.
- Recovered with ZeroBounce (2026-12-14, `recover-zb`): 222 `no_buyer` leads with a named decision-maker and an email that Hunter's rule rejected were checked. 89 came back `valid` (40 percent), 108 invalid, 24 catch-all, 1 do_not_mail. NeverBounce was then run on the 89: catchall 62, valid 15, unknown 12, none invalid. The 12 unknown were moved back to `no_buyer` (reason `nb_unknown`); 77 stay `enriched` with `email_source` `zb-recovered`. Hunter's verifier on those 77: all `accept_all`, scores 70 to 82 (17 at 75 or more, 60 below). None has been signalled, selected, drafted or sent yet.

## Touches (read 2026-12-17)
- Touch 1 sent: 143. Approved and waiting: 302. Held: 10 (4 of them consumer hotmail.com addresses, held 2026-12-17, problem `consumer_microsoft`). Scheduled: 1. Cancelled: 1.
- Touch 2 sent: 98. Approved and waiting: 35.
- Touch 3 sent: 52. Approved and waiting: 5. Scheduled: 16.
- Touch 1 sent by opener: story 86, builder 44, outcome 13.
- Touch 1 sent by batch number: batch 3 has 54, batch 4 has 40, batch 5 has 49.
- Touch 1 sent per day: Dec 1: 12, Dec 2: 23, Dec 3: 19, Dec 4: 3, Dec 8: 17, Dec 9: 14, Dec 10: 22, Dec 11: 25, Dec 12: 1, Dec 14: 3, Dec 16: 4. Few first emails went out on 14 and 16 Dec: follow-ups are scheduled first and take the day's allowance.

## First emails: bounces and replies (read 2026-12-17)
- First emails sent: 143. Bounced: 6. Rate: 4.2 percent.
- Of the last 30 first emails sent (the window the auto-pause uses): 0 bounced.
- Replies recorded in the database: 0. No lead has status replied, and no touch has an outcome other than bounce.
- Bounces by opener: story 3 of 86, builder 3 of 44, outcome 0 of 13.
- Bounces by receiving mail host (`leads.mail_host`, saved at send time):
  - google: 3 of 92
  - microsoft: 1 of 36
  - gateway: 1 of 6
  - none: 1 of 1
  - other: 0 of 8
- Suppression rows: 528. By reason: notion-contacted 405, sheet-dropped 45, sheet-sent 43, do-not-contact 23, bounce 6, notion-bounce 6. There is no policy-block row.
- Email checks saved on leads (read 2026-12-17): ZeroBounce verdicts on 400 leads (valid 260, invalid 109, catch-all 24, do_not_mail 5, abuse 1, unknown 1); 10 of the 260 valid are leads that were sent. NeverBounce results on 229 leads (valid 98, catchall 96, unknown 33, invalid 2).

## Mailbox (read 2026-12-17)
- One mailbox: soban@kodoai.xyz. Enabled since 2026-11-10.
- Paused: no. Daily cap: 40. `ramp_from` 2026-12-09.
- Allowance stamped today (2026-12-17): 40.
- Replies last read: 2026-12-17 15:07 UTC (mailbox `replies_checked_at`).
- Holiday pause: no sending 2026-12-20 to 2027-01-04. See Settings that matter for the restart steps.
- One error seen (2026-12-13): the send tick at 13:00 UTC on 2026-12-13 logged a Gmail 403 "quota exceeded, units per minute per user" while reading a reply thread. It looks like a one-off rate limit. Not investigated further.

## Settings that matter (stored value, else the default in `gtm/settings_store.py`; sending_on, nb_enabled and the pause dates read 2026-12-17, the rest 2026-12-14)
- sending_on: on
- Holiday pause (2026-12-14): `send_pause_from` 2026-12-20, `send_pause_to` 2027-01-04 (inclusive, Chicago day). `send_tick` still reads replies but schedules and sends nothing in the range. Sending resumes 2027-01-05. The VM has the pause code (checked 2026-12-17). The owner confirmed 2026-12-17: pause ends 4 Jan, sending back on 5 Jan.
- Restart after the pause (owner plan): a softer ramp. Set `ramp_start` (10 to 15) AND run `mailbox unpause` to reset `ramp_from`. A pause alone does not restart the ramp.
- cap_microsoft_day: default 8, not stored (built 2026-12-17). Caps first emails per day to Microsoft-hosted leads.
- ramp_start: default 0 (use the built-in 20), not stored (built 2026-12-17).
- Built 2026-12-17, uncommitted, NOT deployed to the VM: the two settings above, and `select` skipping consumer Outlook, Hotmail, Live and MSN addresses (`consumer_microsoft`).
- autopilot_on: on. State: "paused: daily cap". Limit: $45. Started 2026-12-12 16:54 UTC.
- walk_schedule_enabled: on. walk_tiles_per_run: 8.
- sheet_queue_on: on. sheet_queue_size: 1000. sheet_writeback_on: on.
- recontact_on: off.
- zb_gate_mode: shadow (not stored, so the default applies). It is ignored now because `nb_enabled` is false.
- nb_enabled: false (set 2026-12-14, still false 2026-12-17). NeverBounce is not called; ZeroBounce alone decides (valid passes, everything else holds). A first email parked more than 14 days is checked again with ZeroBounce (`PARKED_DAYS` 14).
- send_anytime: off.
- Daily caps: serper queries 1500 (stored; a job on 2026-12-13 stopped at a cap of 800, so the stored value was changed after that), harvest $9, apify $2.90, hunter 290 credits, prospeo 14, gemini $10.
- Daily caps at the default: neverbounce 200 (unused now), zerobounce 300.
- The Serper cap read 800 in the 2026-12-13 job and is 1500 now because the owner changed the stored value (confirmed 2026-12-17).

## Migrations (read 2026-12-17)
- 0001 to 0025 are applied. Checked from the columns and data: `nb_result` and the 0022 columns, `zb_status` (0023), `mail_host` (0024), `touches.bounce_kind` (0025, checked in the database 2026-12-17), and touches tagged `outcome` (0021).

## VM (gtm-worker, us-west1-b)
- Service gtm-worker: active (read 2026-12-17). Running since 2026-12-17 05:53 UTC (the last deploy). VM is RUNNING.
- The deployed `gtm/` files match git HEAD aafbd0c (checked by checksum for send, select, neverbounce, recover, enrich, settings_store and cli). The uncommitted 2026-12-17 changes (`ramp_start`, `cap_microsoft_day`, consumer Outlook skip) are not on the VM; the VM's `settings_store.py` has no `cap_microsoft_day` yet.
- The 4 Apify secrets (APIFY_API_KEY, _2, _3, _4) hold the rotated keys (new versions added 2026-12-14); on the VM all 4 work.
- Secrets in Secret Manager: 24 (2026-12-17).
- CI: GitHub Actions CI passed on the latest runs, through aafbd0c (2026-12-17). The last Deploy web run read was 2026-12-14 22:31 UTC (success, commit 0cd4caf, nav link).

## Provider balances (read-only account calls; Serper, ZeroBounce and NeverBounce 2026-12-17, the rest 2026-12-14)
- Hunter (4 keys): key 1 used 50 of 50 (resets 2027-01-02). Key 2 used 50 of 50 (resets 2026-12-15). Key 3 is plan Starter, used 434.5 of 2,000 (resets 2027-01-03). Key 4 used 32 of 50 (resets 2027-01-06).
- Serper (4 keys): key 1 balance 43,090. Keys 2, 3 and 4 are at 0 or below (0, -8, -2).
- ZeroBounce: key 1 has 1,436 credits. Key 2 has 2.
- NeverBounce: 382 paid credits left (unused; the owner is not renewing, and select switches NeverBounce off when 10 or fewer are left).
- Harvest: balance $11.76.
- Apify, monthly allowance left (4 free accounts, all working): $4.08, $1.76, $1.76, $4.09. Total $11.69.

## Google Sheet tabs
- Utah, Newyork, Texas: the owner's lead tabs. Newyork and Texas have the OS-written `os_status` column. Utah does not.
- Queue: 242 rows under the header. Columns: business, owner_name, domain, linkedin_search, email, status, lead_id.
- LinkedIn outreach: 60 rows under the header (added 2026-12-13; Contacted, Replied and Notes are blank for the owner). Columns include owner name, title, company, city, state, LinkedIn URL, last activity, posts in last 90 days, why picked, Contacted, Replied, Notes.

## Recent worker jobs (last 12 read)
- The last job types seen: draft (done 17:39 UTC), sheet-paint (done 14:00), sheet-queue (done 13:00), walk (done 13:00, 8 tiles, 117 new leads), enrich runs (done) and one enrich stopped by the Serper daily cap.
- All jobs ever: done 339, failed 39, paused_budget 18, cancelled 1.

## Inbox placement (MailReach, owner pasted 2026-12-17, 30 days, unverified by us)
- Gmail: score 100, inbox 100 percent, 852 sent, 746 received, 14 conversations.
- Outlook: score 75 "Damaged" (an earlier paste showed 92 over 180 days), inbox 92 percent, 621 sent, 405 received, 39 saved from spam, 5 conversations.
- Warm-up settings changed from start 20, +2, max 25 conversations to start 16, +1, max 16. That is about 35 to 48 warm-up emails a day per mailbox, separate from cold sends.
- Detail and older tests: [strategy/deliverability.md](strategy/deliverability.md).
