# Email copy and angle strategy

Status: **DECIDED 2026-11-30 and built on branch `touch1-rewrite` (not merged, not pushed, not deployed).** Design: `docs/superpowers/specs/2026-11-29-touch1-rewrite-design.md`. Plan: `docs/superpowers/plans/2026-11-30-touch1-rewrite.md`. What is open now is in `docs/HANDOFF.md` section 0. The notes below are history (parked 2026-11-12, unparked 2026-11-29). The decision is at the bottom.

## What to finalise
1. The instruction documents for email drafting: `MedSpa/` (source of truth), the condensed copy `gtm/data/signal_prompt.md`, and the mechanical checks in `gtm/draft.py` (`check_draft`). Touch 1 is now fixed text in `gtm/draft.py`; the old Touch 1 prompt file is gone.
2. The angles (today: vectors `conversion_recovery`, `capacity`, `rebooking_retention`; lanes signal-led vs relevance-led) and how to adjust them from data, not from opinion.
3. Owner's stated copy requirement (2026-11-12): emails must be very simple and easy to understand, still following the `MedSpa/` guidelines.

## Facts to start from
- Sending history Batch01-03: 218 Touch 1 sends, 12 bounces (5.5%), 4 negative replies, 2 out of office, **0 positive**. Nothing was logged after 2026-10-12 (`docs/spikes/sending_history.md`).
- Website-only evidence gave 0 of 6 dated signals, so most leads are relevance-led with thin personalisation (`docs/spikes/signals_dry_run.md`).
- Open question put to the owner and not yet answered: why 0 positive replies in 218 sends (angle, list, or something else)?

## Needed from the OS before the strategy can be data-driven
- The angle (vector and lane) stored on every draft, so response rate can be compared per angle.
- Response rate and bounce rate per batch and per lead on the Metrics page.
- Editing: per-draft edit of subject, opener and body; a bulk "rewrite with this instruction" using Gemini with a before/after preview, with the mechanical checks re-run after every rewrite.

## Where this is tracked
`docs/HANDOFF.md` section 9 (open items) points here.

## Update 2026-11-29 (owner's read, to continue in a new session)
- Nothing was sent after 2026-10-12 and no follow-ups went out, so Batch03 (30 leads) is missing Touch 2 and 3. Batches 1 to 3: 218 first emails, 12 bounces (5.5%), 4 negative replies, 2 out-of-office, 0 positive.
- Owner follows Rob Snyder's framework and believes it is 99 percent complete; the missing 1 percent costs replies and engagement (an assumption, not tested).
- Owner's hypothesis: the opener should be founder-led, not name-dropping. The old Touch 1 line named three big clients; the owner confirmed on 2026-11-29 that the work was not KodoAI's, so it is removed and `check_draft` blocks it. The owner has no med-spa customer yet, so any customer-experience opener is unavailable. Verify every claim is true before it is sent.
- Plan: study Rob Snyder's published writing (Substack and other articles) for how to land a first customer, compare with the current rules, then rewrite the Touch 1 rules and test per batch of 100.
- Reference: owner's ChatGPT comparison with swans.co (custom AI department for personal injury law firms: sells the business outcome first, custom build around each firm's tools). KodoAI's med-spa offer is the same model with a narrower scope (inquiry to booking, capacity, rebooking). Swans' results and founder background are its own proof and must not be transferred to KodoAI.

## Decision 2026-11-30
- Touch 1 is fixed text, no model call. Two openers, `story` and `builder`, are assigned per lead (about 50/50) and stored in `touches.opener`, so Metrics "By opener" can compare them. First test: `conversion_recovery` only.
- Only facts the owner confirmed may appear (spec section 3). No named client, no "we've worked with", no result or number.
- Touch 3 is a plain goodbye with a question. Touch 2 is one question.
- Up to 29 contacts (27 expected after the decision-maker check; one is a provider, one other is not a decision-maker) from Batch 03 with a delivered, non-role email can be re-approached early as round 2 (spec section 5.8). `recontact_on` stays the owner's switch.
- Not decided here: a third opener, a signal line in the email, a law-firm batch. They wait for the first results.
