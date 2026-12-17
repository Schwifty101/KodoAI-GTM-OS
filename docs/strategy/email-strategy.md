Last checked: 2026-12-13

# Email strategy: copy, angles and bounce rate

Live counts are in [../STATE.md](../STATE.md). The game plan is in [../PLAN.md](../PLAN.md). Inbox placement facts are in [deliverability.md](deliverability.md). The rules text lives in `MedSpa/` and is not redefined here.

## What goes out today (read from `gtm/draft.py` on 2026-12-13)
- Touch 1 is fixed text. No model writes it.
- Three openers exist in the code: `story`, `outcome`, `builder`.
  - New leads get `story` or `outcome`, about 50/50, chosen by a hash of the lead id (`ARMS`).
  - `builder` was used from 2026-11-30 to 2026-12-08. It is retired. It stays in the code so the touches already tagged `builder` still read right.
  - The tag becomes `story_edited`, `outcome_edited` or `builder_edited` when the owner edits the body.
- Only the vector `conversion_recovery` has Touch 1 text. Other vectors are skipped and stay `selected` (see [../PARKED.md](../PARKED.md)).
- Touch 1 limits: 45 to 70 words, one question, no number, no offer, no em dash, no banned phrase.
- Touch 2 is one question. Touch 3 is a plain goodbye with a question. Both are fixed templates.
- Cadence: Day 0, Day 3, Day 7. No Touch 4.
- `check_draft` blocks any claim about past work or clients (code `past_work_claim`) and the old named clients.
- The three Touch 1 texts must equal the "Touch 1 openers" section of `MedSpa/KodoAI-Cold-Outreach-Writing-Rules.md`. A test compares them.
- Design: [spec 2026-11-29](../superpowers/specs/2026-11-29-touch1-rewrite-design.md). Plan: [Touch 1 plan](../history/plans/2026-11-30-touch1-rewrite.md).

## Facts only the owner can confirm
- Only facts the owner confirmed may appear in an email (spec section 3 and the Confirmed facts in the Writing Rules).
- No named client, no "we've worked with", no result, no number.
- The owner has no med spa customer yet.

## What was measured so far
- Earlier batches in Notion (Batches 1 to 3, before the OS): 218 first emails, 12 bounces, 4 negative replies, 2 out of office, 0 positive. Source: [sending_history.md](../spikes/sending_history.md). That file is a record from before the OS.
- Through the OS (sent, bounced, replies, by opener): live counts are in [../STATE.md](../STATE.md).
- Few or no replies this early is what the research expects. See the reading rule in [../PLAN.md](../PLAN.md) and [../research/snyder/README.md](../research/snyder/README.md).
- Why the earlier batches got 0 positive replies is not known. It was never answered.

## Bounce rate v2 (built 2026-12-10)
- Goal: first-email bounce rate at or under 3 percent.
- Two email checks run at `select`: NeverBounce, then ZeroBounce.
- Setting `zb_gate_mode`:
  - shadow (today's default): the old NeverBounce rule (`nb_passes`) decides. ZeroBounce is saved on the lead and logged only.
  - enforce (later, owner decides): ZeroBounce must say `valid` and NeverBounce must not say `invalid` or `disposable`.
  - In both modes a ZeroBounce hard negative (invalid, abuse, spamtrap, do_not_mail) blocks.
- `nb_passes`: `valid` passes. `catchall` passes unless the mail host is a filter host (Proofpoint and similar, `gtm/mailhost.py`). `unknown`, `invalid` and `disposable` do not pass.
- A Touch 1 parked more than 14 days (two weeks, owner 2026-12-14; was 2 days) (`PARKED_DAYS` in `gtm/send.py`) is checked again before it sends. ZeroBounce first, then NeverBounce under the same mode rule. A fail holds it as `email_stale` or `zb_<status>`. An API error or a spent cap leaves it scheduled.
- A 5.7.1 bounce (recipient server refuses us by policy) writes a `policy-block` suppression row for the lead's domain, unless it is a free-mail domain.
- The auto-pause judges the last 30 first emails (Touch 1 only) inside 7 days or since `ramp_from`. It pauses at 3 or more bounces and a rate over 3 percent, with at least 30 first emails. Any complaint pauses.
- Select skips owner emails at outlook.com, hotmail.com, live.com and msn.com (`consumer_microsoft`, built 2026-12-17, not yet deployed to the VM). Consumer Outlook junked our test mail.
- Setting `cap_microsoft_day` (default 8, 0 = none) limits Touch 1 emails per day to Microsoft-hosted leads (`schedule_approved`, `gtm/send.py`; built 2026-12-17, not yet deployed).
- `leads.mail_host` is saved at send time. Metrics has a "By receiving mail host" table.
- Sends in one time zone go lower-risk mail hosts first.
- Spec: [bounce rate v2](../superpowers/specs/2026-12-10-bounce-rate-v2-design.md). The older [bounce reduction spec](../superpowers/specs/2026-12-09-bounce-reduction-design.md) is partly superseded. What survives is in [../superpowers/INDEX.md](../superpowers/INDEX.md).

## Not decided
- A signal line in the email, and a law-firm batch: parked. See [../PARKED.md](../PARKED.md).
- Whether the words "handoff" and "custom AI systems" in the builder opener are the buyer's own words. The Snyder notes say they are ours. The builder opener is retired.

## Research
- [Snyder research](../research/snyder/README.md): read in full on 2026-12-13. The reading is done. Its findings feed [../PLAN.md](../PLAN.md).
