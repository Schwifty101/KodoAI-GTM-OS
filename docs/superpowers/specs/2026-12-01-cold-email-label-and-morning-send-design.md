# Cold Email label and morning send slots (design, 2026-12-01)

Status: approved 2026-12-01 and built (uncommitted, branch cold-email-label-morning-send). `gmail_service` loads a stored token with its own scopes, so the old token keeps sending until re-consent; labelling fails soft until then.

## Intent
1. Every email the worker sends carries the existing Gmail label "Cold Email".
2. Emails go out only in the morning of each lead's local day (7:00 to 11:00), spaced out with random gaps, never in a burst.

## Why
- The label was forgotten; 7 of the first 20 emails are already sent without it.
- Owner wants early-day sends. Research (vendor data only, no med-spa data): Smartlead 850M emails put the best reply hour at 7am local; Belkins 7.5M shows 5-8am and 8am-12pm about equal, afternoon lower. 4-6pm is at or below baseline in both. Owner decided morning only, no end-of-day slice.

## Goals
- Label on every sent message (Touch 1, 2, 3, worker and terminal `send --confirm`), via the one send path.
- Label the 7 already-sent emails.
- Send times inside 7:00-11:00 lead-local, Mon-Fri, 2-5 minute random gap between sends from one mailbox, planned times visible on the Send page.

## Non-goals
- No end-of-day window. No A/B test of hours. No change to ramp (20, +3/day, cap 40), 3% bounce auto-pause, cadence Day 0/3/7, or `send_anytime` (rehearsal only).
- No change to who gets drafted or approved.

## Constraints (verified in code)
- Single send path: `send_scheduled` (`gtm/send.py:119`) -> `create_draft`, `send_draft` (`gtm/gmail.py`). `drafts.send` returns `threadId`; sent message id is discarded today.
- Gmail scopes today: `gmail.compose`, `gmail.readonly` (`gmail.py:14`). Labelling a message needs `gmail.modify` (believed, not verified against Google docs; the build must check). Existing token must be re-consented on the Mac, then uploaded: `gcloud secrets versions add gmail-token ...`, worker restart (runbook `docs/runbooks/cloud-runner.md`). These are owner steps.
- Label ids are per mailbox, so look up the id by name with `labels.list`.
- Window today: `SEND_START, SEND_END = 9, 16`; `pick_send_at` is uniform from now to 16:00; no spacing (`send.py:22,70`). Null tz = America/Chicago.
- Allowance counts per UTC date and is global per mailbox; tz-spread morning windows (7am ET to 11am PT) stay inside one UTC date.

## Approaches considered
- A (chosen): place each email in a planned slot with a random gap.
- B: keep random times, narrow window, enforce gap at send time. Rejected: planned times would mislead and bunching remains on late starts.
- C: no planned times, one send per tick when gap elapsed. Rejected: Send page loses planned times, order unpredictable.

## Design
### Label
- Add `gmail.modify` to SCOPES.
- `gmail.py`: `label_id(svc, name)` (cached per service) using `labels().list`; `label_thread(svc, thread_id, label_id)` using `threads().modify` with `addLabelIds`.
- In `send_scheduled`, after a successful `send_draft`: apply label to the thread. Best effort: a label failure or a missing label prints a warning and never changes the touch from `sent`, never blocks sending. (My call: the owner said the label exists; do not create it.)
- New CLI `label-sent [--confirm]`: dry run by default; lists `touches` with status `sent` and a `gmail_thread_id`, excluding `TEST_` / `REHEARSAL_` leads, and labels each thread. Idempotent. It needs the new scope, so it runs after re-consent.

### Morning slots
- Constants: window 7:00 (inclusive) to 11:00 (exclusive) lead-local, Mon-Fri. `in_window` uses them; `send_scheduled` still defers a due touch outside the window.
- `schedule_approved`: for each approved touch whose lead is in window now (same ordering as today: follow-ups first, then oldest approved), assign `send_at = max(now, last planned send_at for this mailbox today) + random 2 to 5 minutes`. The "last planned" includes touches already `scheduled` for that mailbox. If the slot falls at or after that lead's local 11:00, leave the touch `approved`; a later tick (next weekday) retries. Room check by allowance is unchanged.
- Touches whose window has not opened yet stay `approved` (as today) and are slotted by the first tick after their window opens.
- `respread_stale` unchanged (stale scheduled go back to approved and are re-slotted).
- Gap is a module constant (2 to 5 minutes), not a setting. (My call.)

### UI text
- `web/app/send/page.tsx:195` and `web/lib/settings.ts:37`: text becomes "Mon to Fri, 7:00 to 11:00 in each lead's local time, spaced a few minutes apart". CLAUDE.md Sending section updated.

## Tests
- Update the ~10 window tests listed (window bounds 7/11, `pick_send_at` replacement, stale respread). Add: gap between consecutive slots is 2-5 minutes; no slot at or after the lead's 11:00; two time zones in one tick; label applied after send; label failure does not undo `sent`; fake Gmail gains `labels()` and `threads().modify`. Add a `label-sent` dry-run test. No real Gmail or real DB writes in tests.

## Left to the builder
- Exact `pick_send_at` replacement shape; naming; verifying the Google scope rule before relying on `gmail.modify`.

## Owner steps after build
1. Move or delete `.secrets/token_soban@kodoai.xyz.json` on the Mac and run a Gmail command so the browser sign-in grants `gmail.modify` (the old token still works, so the browser only opens once it is gone).
2. Upload the new token to Secret Manager and restart the worker.
3. Run `label-sent` (dry run, then `--confirm`) for the 7 sent emails.
4. Deploy to the VM when the queue is idle.
