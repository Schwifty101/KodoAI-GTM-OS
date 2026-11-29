# Parked task: finalise the email copy and angle strategy

Status: **UNPARKED 2026-11-29 (owner: the OS is complete, start the email strategy; see the update at the bottom).** Was parked by the owner on 2026-11-12. Come back to this when the strategy for the ongoing Batch03 is finalised (Batch03 is still the live Notion log until about 100 unique sends). Not part of the OS build brainstorm.

## What to finalise
1. The instruction documents for email drafting: `MedSpa/` (source of truth), the condensed copies `gtm/data/draft_prompt.md` and `gtm/data/signal_prompt.md`, and the mechanical checks in `gtm/draft.py` (`check_draft`).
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
- Owner's hypothesis: the opener should be founder-led, not name-dropping. The current line "We've worked with Rolls-Royce, Saudi Aramco and Patagonia" is in `gtm/data/draft_prompt.md`; the owner has no med-spa customer yet, so any customer-experience opener is unavailable. Verify every claim is true before it is sent.
- Plan: study Rob Snyder's published writing (Substack and other articles) for how to land a first customer, compare with the current rules, then rewrite the Touch 1 rules and test per batch of 100.
- Reference: owner's ChatGPT comparison with swans.co (custom AI department for personal injury law firms: sells the business outcome first, custom build around each firm's tools). KodoAI's med-spa offer is the same model with a narrower scope (inquiry to booking, capacity, rebooking). Swans' results and founder background are its own proof and must not be transferred to KodoAI.
