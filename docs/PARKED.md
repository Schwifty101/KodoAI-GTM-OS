Last checked: 2026-12-14

# Parked and on-hold items

Each item: what it is, why parked, when to look again, who decides, where the design is. Nothing here runs by itself. For live numbers see [STATE.md](STATE.md). For the active plan see [PLAN.md](PLAN.md).

## Strategy

### 1. Option 3: pull signals into who gets emailed
- What: use signals such as a new location, hiring, or running ads to choose who gets emailed. Never put them in the email copy.
- Why parked: the owner chose on 2026-12-13 to keep the current route first.
- Review: January 2027.
- Decides: owner.
- Links: [PLAN.md](PLAN.md), [Snyder research](research/snyder/README.md), [signals dry run](spikes/signals_dry_run.md).

### 2. Option 4: switch the vertical to plaintiff injury law firms
- What: sell the same kind of service to injury law firms instead of med spas.
- Why parked: not before January, and only after several batches of both routes show nothing. There is no fixed end-of-January date.
- Review: after January 2027.
- Decides: owner.
- Links: [PLAN.md](PLAN.md), [email strategy](strategy/email-strategy.md).

### 3. The capacity and rebooking_retention vectors
- What: Touch 1 text for the other two vectors. Code today has Touch 1 text only for `conversion_recovery` (`TOUCH1_VECTORS` in `gtm/draft.py`).
- Why parked: the first test uses one vector. Leads on other vectors stay `selected` and show as Skipped on /drafts.
- Today (2026-12-13): 255 leads have vector conversion_recovery, 14 have capacity, 0 have rebooking_retention.
- Review: after the first results.
- Decides: owner.
- Links: [spec 2026-11-29 Touch 1 rewrite](superpowers/specs/2026-11-29-touch1-rewrite-design.md).

## Email checks and sending

### 4. Flip zb_gate_mode from shadow to enforce (moot since 2026-12-14)
- Moot: `nb_enabled` is false, so `select` and the send re-check ignore `zb_gate_mode` and ZeroBounce alone decides (checked in `gtm/select.py` and `gtm/send.py`, and in the stored settings, 2026-12-15). The flip only matters if the owner sets `nb_enabled` back to true.
- What: in enforce mode a lead needs ZeroBounce `valid` and NeverBounce not `invalid` or `disposable`. In shadow mode the old NeverBounce rule decides and ZeroBounce is only logged. Hard negatives block in both modes.
- Why parked: wait for about a week of shadow data first. Today the setting is shadow (the default; nothing stored).
- Review: about a week after shadow data starts to collect. ZeroBounce was saved on only 6 leads on 2026-12-13.
- Decides: owner. Do not flip it without his yes.
- Links: [spec bounce rate v2](superpowers/specs/2026-12-10-bounce-rate-v2-design.md), [superpowers index](superpowers/INDEX.md).

### 5. Save the bounce type on touches (done 2026-12-15, owner approved)
- Done: migration 0025 adds `touches.bounce_kind` (`address` or `policy`). `apply_reply` sets it on the sent touch with the outcome. Older bounces stay empty. The old text below is the original problem.
- What: record whether a bounce was 5.1.1 (bad address) or 5.7.1 (policy block) on the touch. Today a 5.7.1 bounce writes a policy-block suppression row for the domain, but the touch has no bounce-type column (checked in the touches columns on 2026-12-13).
- Why parked: not built. Owner decision pending. It needs a migration and the owner's yes.
- Decides: owner.

### 6. NeverBounce: not renewing
- Decided 2026-12-14: the owner will not renew NeverBounce (not helpful). 471 paid credits were left on 2026-12-13.
- Consequence to handle before the credits run out: `select` still runs NeverBounce first, and the enforce rule needs "NeverBounce not invalid or disposable". With no credits the NeverBounce check fails. Built 2026-12-14: setting `nb_enabled` (default true). Set it to false to make ZeroBounce the only check (valid passes; everything else holds). It switches itself: when a NeverBounce reply says 10 or fewer credits are left, or a failed check says credits, `nb_enabled` becomes false for good (owner's decision, 2026-12-14). It also makes ZeroBounce the decider, like enforce. The owner flipped it to false on 2026-12-14 (bake-off: NeverBounce caught none of the 3 bad emails ZeroBounce missed and held 39 good `unknown` ones), so ZeroBounce alone decides from then on. Set it back to true to use NeverBounce again.
- Review: when the balance is near zero (at about 15 checks a day it lasts about a month; verify the real daily use).
- Decides: owner.

### 7. Apify keys rotated (done)
- The owner rotated all 4 Apify keys on 2026-12-14. The new values were added as new versions of the 4 Secret Manager secrets and the worker was restarted the same day. On the VM all 4 keys work (4 separate free accounts, $11.69 left this month in total). Nothing to do. Free plans reset monthly.

### 8. Retry scheduler for named-owner no_buyer leads
- What: a daily tick that retries enrich for leads that have a named owner but no verified email. Design discussed: a `last tried` date column on leads, a daily tick, a default gap of 30 days. Measure the first pass of about 700 leads first. If under 3 percent are found, use a 60 day gap and stop after 2 tries.
- Today (2026-12-13): 829 no_buyer leads have an owner name. A manual Retry later button exists on /batches. The scheduler and the column are not built (leads has no such column).
- Not the same as `recover-zb` (2026-12-14, 77 kept enriched), which only rechecked leads whose email Hunter rejected. The 636 named owners with no email at all were not retried; only a manual retry (Retry later, or `enrich --retry-no-buyer --named-only`) covers them.
- The 636 named owners with no email: owner decided 2026-12-15 not to retry them now. Look again after January 2027.
- Why parked: on hold by the owner on 2026-12-12. Needs a migration and the owner's yes.
- Decides: owner.

### 9. Recontact (recontact_on)
- What: send round 2 and 3 to contacts who did not reply after 60 days. Built, deployed, off by default.
- Today: recontact_on is off.
- Why parked: owner decided 2026-12-15: stays off until there is a viable result (a reply or a paying client). The owner also has to decide the email footer first (opt-out line and postal address are empty on purpose).
- Rules: see CLAUDE.md, Recontact.
- Links: [spec recontact](superpowers/specs/2026-11-26-recontact-policy-design.md), [runbook](runbooks/cloud-runner.md).

### 10. MailReach re-test
- What: run another MailReach placement test if Google Workspace inbox placement gets worse.
- Trigger: a drop in placement or a rise in bounces or silence from Google Workspace recipients.
- Decides: owner.
- Links: [deliverability](strategy/deliverability.md).

## Data sources and pages

### 11. The /sheet page in the web UI (DONE 2026-12-15, built on branch worktree-agent-aa92eaad1fd9173ca)
- What: a page for the sheet. It would show an import dry run in the browser, sync of changed rows, the Queue status, colour write-back preview and the switches in one place.
- Done: `/sheet` in the nav shows the switches (edit in place), import and sync Preview/Apply, Queue counts (waiting, verified, failed from `sheet_rows`; pasted count from the last queue Preview), colour Preview/Apply and recent sheet jobs. It reuses `PreviewApply`, so the Settings block and this page share one Preview. Not built: accept or ignore per changed row, queue reorder, a colour write log.
- Why parked: the owner deferred it on 2026-11-17 until the OS was complete. If built it needs its own `verify_*.mts` script, like /scrape and /batches.
- Design: [spec plan 5](superpowers/specs/2026-11-17-plan5-sheet-import-and-manual-queue-design.md).

### 12. Overture and OSM source pilots
- Serper Maps as a scrape provider: built (`gtm/serper_maps.py`, setting `scrape_provider`, default apify). Apify stays the default. Serper is the fallback only (owner, 2026-11-14).
- Overture Maps: `scripts/overture_probe.py` exists and the result is in [overture_probe.md](spikes/overture_probe.md). No Overture code exists in `gtm/`. Parked.
- OSM: [osm_probe.md](spikes/osm_probe.md). Rejected as the primary source.
- Google Places API data is not stored (policy): `gtm/places.py` is parked and unused.
- Other notes: [spikes README](spikes/README.md), [old pilot plan](history/next-source-pilot-2026-11-14.md).
- Decides: owner.

### 13. Open Notion leftovers
- The tracker callout "Which database is live" still says to write new prospects to Batch03. Reword it, or keep it until Batch 03 has about 100 unique sends.
- The "Signal-led requirements" and "Relevance-led requirements" lists still use those words. Reword if wanted.
- Step 5 still tells the reader to log sends by hand in Batch03. Decide whether the OS replaces the manual log.
- The workspace page "Operating Rules" was not checked.
- Notion rules: never delete, move or edit rows of the Batch databases. No keys or emails in pages.
- All of this is unverified as of 2026-12-13: I did not open Notion. The list comes from [the 2026-12-01 handoff](history/handoff-website-and-notion-2026-12-01.md).
- Decides: owner.

### 14. kodoai.xyz website check
- What: list every claim on the website and mark it true, reword or remove. Only the owner edits the site. The list of flagged items is in [the 2026-12-01 handoff](history/handoff-website-and-notion-2026-12-01.md), Task A.
- Today: unverified. I did not open the website.
- Decides: owner.

### 15. ChatGPT workflow: retired
- The owner stopped using ChatGPT on 2026-12-14. Re-uploading the `MedSpa/` files is no longer needed. Nothing to do.
- The `MedSpa/` files stay as the outreach rules the code follows. The "ChatGPT" in some file names is historical.

### 16. Vercel online access
- Done: https://os.kodoai.xyz and https://gtm-os-web-woad.vercel.app both answered HTTP 200 on 2026-12-13 (login page).
- Open (from the old note, unverified today): the owner logs in once at os.kodoai.xyz to confirm the email link lands on the live site.

### 17. Small follow-ups from the 2026-12-01 handoff
- Dropped by the owner on 2026-12-15 (Queue result column, "Dr Jane" greeting, send-time draft re-check, Alaska and Hawaii ramp edge). Not planned.

### 18. MedSpa files: stale opener lines
- Fixed on 2026-12-13: the "story or builder" lines and the opener word counts now say story and outcome (builder is retired; story about 58 words, outcome about 52).
- Closed. No re-upload step (see item 15).

### 19. Evidence quality and Scrapling pilot
- What: a 2026-11-17 plan to improve evidence with Scrapling page rendering. See [the plan](history/plans/2026-11-17-evidence-quality-scrapling-pilot.md).
- Today: no pilot code on main. Work sits only on branch `codex/evidence-pilot-20261117`. Whether the pilot ever ran: unverified.
- Decides: owner.
