Last checked: 2026-12-13

# Specs and plans index

Each status was checked against code and git on 2026-12-13.

- Old plans now live in `docs/history/plans/`.
- The roadmap stays here: [2026-11-12-gtm-os-roadmap.md](plans/2026-11-12-gtm-os-roadmap.md) (built and live, the six-plan map; proof `gtm/jobs.py`, `web/app/metrics`).

## Specs (15)

| Date | Spec | Purpose | Status | Proof |
|---|---|---|---|---|
| 2026-11-09 | [2026-11-09-kodoai-gtm-os-design](specs/2026-11-09-kodoai-gtm-os-design.md) | The first design: scrape, clean, enrich, signals, select, draft, send. | built and live | `gtm/scrape.py`, `gtm/enrich.py`, `gtm/select.py`; commit a55cf02. Its header still says draft. |
| 2026-11-12 | [2026-11-12-gtm-os-operating-layer-design](specs/2026-11-12-gtm-os-operating-layer-design.md) | Settings, budget caps, jobs queue, worker, pages. Basis for the six plans. | built and live | `gtm/jobs.py` (90e14f0), `gtm/worker.py`, `gtm/budget.py`, migration 0007. |
| 2026-11-14 | [2026-11-14-plan4-drafts-and-sending-design](specs/2026-11-14-plan4-drafts-and-sending-design.md) | Drafts in the database, send tick, Drafts and Send pages. | built and live | `gtm/send.py` (fce8e88), `web/app/drafts`, `web/app/send`, migration 0013. |
| 2026-11-17 | [2026-11-17-plan5-sheet-import-and-manual-queue-design](specs/2026-11-17-plan5-sheet-import-and-manual-queue-design.md) | Import the owner's Google Sheet and keep a manual queue tab. | built and live | `gtm/sheet_import.py` (ed08971), `gtm/sheet_queue.py`, migration 0015. |
| 2026-11-24 | [2026-11-24-autopilot-design](specs/2026-11-24-autopilot-design.md) | Autopilot queues the passes until a batch of 100 is full. | built and live | `gtm/autopilot.py` (2ade811), `scripts/rehearse_autopilot.py`. |
| 2026-11-24 | [2026-11-24-plan7-os-status-design](specs/2026-11-24-plan7-os-status-design.md) | The OS writes an os_status column (sent, dropped, open) to the sheet. | built and live | `gtm/sheet_paint.py` (1d4ca65). |
| 2026-11-24 | [2026-11-24-plan8-ui-run-now-design](specs/2026-11-24-plan8-ui-run-now-design.md) | Run-now buttons in the UI with Preview then Apply. | built and live | `web/lib/runnow.ts` (b505ec9), `web/scripts/runnow_unit.mts`. |
| 2026-11-25 | [2026-11-25-yield-aware-walk-design](specs/2026-11-25-yield-aware-walk-design.md) | Walk prefers tiles in the best-yield states. | built and live | `claim_tiles` in `gtm/coverage.py`, `scripts/yield_report.py` (a0095da), setting `walk_yield_order`. |
| 2026-11-26 | [2026-11-26-plan6-metrics-design](specs/2026-11-26-plan6-metrics-design.md) | Home, Metrics and Replies pages. | built and live | `web/app/metrics/page.tsx` (fce8e88), `web/app/replies`, migration 0017. Its header still says draft. |
| 2026-11-26 | [2026-11-26-recontact-policy-design](specs/2026-11-26-recontact-policy-design.md) | Rules to contact people again after 60 days. | built and live (switch is OFF) | `gtm/recontact.py` (c102130), migration 0018, setting `recontact_on` default False. |
| 2026-11-28 | [2026-11-28-ui-usability-design](specs/2026-11-28-ui-usability-design.md) | Readable UI for a dyslexic operator. | built and live | `web/lib/display.ts` (80de73c), `web/components/ui/`. |
| 2026-11-29 | [2026-11-29-touch1-rewrite-design](specs/2026-11-29-touch1-rewrite-design.md) | Fixed Touch 1 text with two openers, no model call. | built and live; opener part superseded | `gtm/draft.py` (5b7b7f5), migration 0019. Header still says draft. Later: the `builder` opener was retired (2026-12-08) and `outcome` replaced it (`ARMS = ("story", "outcome")` in `gtm/draft.py`, migration 0021). No separate spec for that change. |
| 2026-12-01 | [2026-12-01-cold-email-label-and-morning-send-design](specs/2026-12-01-cold-email-label-and-morning-send-design.md) | Gmail label "Cold Email" and spaced morning send slots. | built and live | `_apply_label` in `gtm/send.py`, `gtm/label_sent.py` (ce3afe9). |
| 2026-12-09 | [2026-12-09-bounce-reduction-design](specs/2026-12-09-bounce-reduction-design.md) | Cut bounces: re-check parked emails, mail host order, NeverBounce, new pause rule. | built and live; partly superseded by v2 | See the bounce section below. Its header still says nothing is built. |
| 2026-12-10 | [2026-12-10-bounce-rate-v2-design](specs/2026-12-10-bounce-rate-v2-design.md) | Second verifier (ZeroBounce), shadow mode, 14-day re-check, first-email pause. | built; shadow mode is the default | `gtm/zerobounce.py` (3766df1), setting `zb_gate_mode`, migration 0023, `PARKED_DAYS = 14` in `gtm/send.py`. |

## Plans (18, moved to docs/history/plans)

| Date | Plan | Purpose | Status | Proof |
|---|---|---|---|---|
| 2026-11-09 | [2026-11-09-kodoai-gtm-os](../history/plans/2026-11-09-kodoai-gtm-os.md) | Build plan for the first pipeline. | built and live | `gtm/scrape.py`, `gtm/clean.py`, `gtm/enrich.py`; commit 955e4f4. Operations were later moved to the operating-layer plans. |
| 2026-11-12 | [2026-11-12-plan1-foundation](../history/plans/2026-11-12-plan1-foundation.md) | Settings store, budget, jobs table, worker. | built and live | `gtm/jobs.py`, `gtm/settings_store.py`, `gtm/budget.py`, migration 0007. |
| 2026-11-12 | [2026-11-12-plan2-cloud-runner](../history/plans/2026-11-12-plan2-cloud-runner.md) | Worker on a Google Cloud VM. | built and live | `deploy/deploy.sh` (550bf46), `deploy/gtm-worker.service`, `docs/runbooks/cloud-runner.md`. |
| 2026-11-12 | [2026-11-12-plan3a-scrape-batches](../history/plans/2026-11-12-plan3a-scrape-batches.md) | Coverage tiles, walk, batches of 100. | built and live | `gtm/coverage.py`, `gtm/batches.py`, migration 0010. |
| 2026-11-14 | [2026-11-14-plan3b-pages](../history/plans/2026-11-14-plan3b-pages.md) | Scrape and Batches pages. | built and live | `web/app/scrape`, `web/app/batches/page.tsx` (e9095b1). |
| 2026-11-14 | [2026-11-14-plan4-drafts-and-sending](../history/plans/2026-11-14-plan4-drafts-and-sending.md) | Build plan for drafts and sending. | built and live | `gtm/send.py`, `gtm/draft.py`, migration 0013. |
| 2026-11-17 | [2026-11-17-evidence-quality-scrapling-pilot](../history/plans/2026-11-17-evidence-quality-scrapling-pilot.md) | Pilot: better evidence and Scrapling page rendering. | parked | No pilot script or code on main (the pilot script named in the plan is missing). Work sits only on branch `codex/evidence-pilot-20261117`. Unverified whether it ran. |
| 2026-11-17 | [2026-11-17-plan5-outline](../history/plans/2026-11-17-plan5-outline.md) | Early outline of Plan 5. | superseded | Its own header says superseded 2026-11-23 by the Plan 5 design and plan below. |
| 2026-11-17 | [2026-11-17-plan5-sheet-import-and-manual-queue](../history/plans/2026-11-17-plan5-sheet-import-and-manual-queue.md) | Build plan for sheet import and queue. | built and live | `gtm/sheet_import.py`, `gtm/sheet_queue.py`, `gtm/sheet_verify.py`. |
| 2026-11-24 | [2026-11-24-autopilot](../history/plans/2026-11-24-autopilot.md) | Build plan for autopilot. | built and live | `gtm/autopilot.py`. |
| 2026-11-24 | [2026-11-24-plan7-os-status](../history/plans/2026-11-24-plan7-os-status.md) | Build plan for os_status. | built and live | `gtm/sheet_paint.py` (1d4ca65). |
| 2026-11-24 | [2026-11-24-plan8-ui-run-now](../history/plans/2026-11-24-plan8-ui-run-now.md) | Build plan for run-now buttons. | built and live | `web/lib/runnow.ts`, `web/scripts/verify_runnow.mts`. |
| 2026-11-25 | [2026-11-25-yield-aware-walk](../history/plans/2026-11-25-yield-aware-walk.md) | Build plan for the yield-aware walk. | built and live | `gtm/coverage.py`, `scripts/yield_report.py`. |
| 2026-11-26 | [2026-11-26-plan6-metrics](../history/plans/2026-11-26-plan6-metrics.md) | Build plan for Home, Metrics, Replies. | built and live | `web/app/metrics`, `web/app/replies`, `web/lib/metrics.ts`, migration 0017. |
| 2026-11-26 | [2026-11-26-recontact-policy](../history/plans/2026-11-26-recontact-policy.md) | Build plan for recontact. | built and live (switch is OFF) | `gtm/recontact.py`, `gtm/recontact_pass.py`, `gtm/contact_backfill.py`, migration 0018. |
| 2026-11-30 | [2026-11-30-touch1-rewrite](../history/plans/2026-11-30-touch1-rewrite.md) | Build plan for the fixed Touch 1 text. | built and live; opener part superseded | `gtm/draft.py`, `scripts/replace_old_touch1.py`. `builder` retired, `outcome` added later (see spec row). |
| 2026-12-01 | [2026-12-01-cold-email-label-and-morning-send](../history/plans/2026-12-01-cold-email-label-and-morning-send.md) | Build plan for the label and morning slots. | built and live | `gtm/send.py`, `gtm/label_sent.py` (ce3afe9). |
| 2026-12-10 | [2026-12-10-bounce-rate-v2](../history/plans/2026-12-10-bounce-rate-v2.md) | Build plan for bounce v2. | built; shadow mode is the default | `gtm/zerobounce.py`, `gtm/send.py`, `gtm/replies.py` (f93a592), migrations 0023 and 0024. |

## Bounce specs: what survives and what v2 replaced

Spec: [2026-12-09](specs/2026-12-09-bounce-reduction-design.md). Replaced by parts in [2026-12-10 v2](specs/2026-12-10-bounce-rate-v2-design.md).

Still true from 12-09:
- NeverBounce check at select: `gtm/neverbounce.py`, `nb_check`, `nb_passes`, cap `cap_neverbounce_day`.
- The 12-09 rule `only valid passes` was already changed on 12-09: `nb_passes` lets `valid` through, and `catchall` only when the mail host is not a filter host (`gtm/mailhost.py`). `nb_passes` is now the shadow-mode rule.
- Mail host and risk order: `gtm/mailhost.py`, used in `schedule_approved` in `gtm/send.py`.
- Hunter status and score saved at enrich, NeverBounce result saved: migration 0022.
- Metrics table Bounces by source (and by host since fce8e88).
- Parked re-check exists, and a pass resets `scheduled_for`.

Replaced by v2:
- Parked window: 7 days became 2, then `PARKED_DAYS = 14` (2026-12-14) in `gtm/send.py`.
- Re-check checkers: Hunter plus NeverBounce became ZeroBounce first (`recheck_email`), then NeverBounce. Hunter is no longer in the re-check.
- ZeroBounce added: `gtm/zerobounce.py`, migration 0023, `cap_zerobounce_day`.
- Setting `zb_gate_mode`: `shadow` (default) keeps the `nb_passes` rule. `enforce` needs `zb_decision` (ZeroBounce valid and NeverBounce not invalid or disposable). A ZeroBounce hard negative holds in both modes.
- Pause rule: 12-09 said 50 sends. Now it judges the last 30 first emails (`FIRST_EMAIL_WINDOW`), `pause_min_sends` 30, `pause_min_bounces` 3, in `gtm/config.py`. Follow-ups never count.
- Bounce notice 5.7.1 is a policy block: it also suppresses the domain (`gtm/replies.py`, reason `policy-block`).

## Questions (unverified)

- Evidence pilot plan: did the pilot ever run? Only the branch `codex/evidence-pilot-20261117` has work.
- `zb_gate_mode` live value (a database setting): code default is `shadow`. Check the Settings page.
- Three spec headers are stale: 11-09 (draft), 11-26 plan6 metrics (draft), 11-29 touch1 (draft), 12-09 bounce (nothing built). Should I update them?
- Autopilot spec has no status line.
