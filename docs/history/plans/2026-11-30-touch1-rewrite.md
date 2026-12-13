# Touch 1 Rewrite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the model-written Touch 1 (with the false named-client line) by two fixed, true, founder-led openers split per lead, tagged per touch, compared on Metrics, plus the Touch 3 goodbye and an early re-contact of 29 Batch 03 contacts.

**Architecture:** Touch 1 becomes a fill-in of two constant texts in `gtm/draft.py` (no model call). A new `touches.opener` column records the arm. `check_draft` loses the client-name checks and gains a past-work-claim block. Metrics gets a "By opener" table. Recontact gets an owner-listed early release that skips the 60-day test and the Hunter re-check for listed ledger ids only.

**Tech Stack:** Python 3.14 (uv, pytest, supabase-py), Next.js web app (TypeScript, `npx tsx` unit scripts), Postgres migration applied with psql.

**Spec:** `docs/superpowers/specs/2026-11-29-touch1-rewrite-design.md` (read it first; section numbers below refer to it).

## Global Constraints

- Never send email, approve leads, turn on `sending_on` or `recontact_on`, push or deploy. Everything stays local. Commit by path (`git add <path>`), never `git add -A`. Leave `docs/spikes/2026-11-17-scrapling-evidence-pilot.md`, `scripts/pilot_scrapling_offline.py`, `web/AGENTS.md` and `.worktrees/` alone.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_01QRvHJeyrUfs9h6Gpjb9PCb`.
- One pytest process at a time: `until mkdir /tmp/gtm-pytest.lock 2>/dev/null; do sleep 10; done; uv run pytest -q <paths>; rmdir /tmp/gtm-pytest.lock`. Test rows use `TEST_` (db tests delete every `TEST_%` lead) or `REHEARSAL_` for manual ones. Tests never run `recontact --confirm` or `release-early --confirm` on the real database except with `TEST_` fixtures the test creates and removes.
- Never print or commit keys. US English, no em dash, no all-caps in UI text.
- Touch 1 body: 45 to 70 words by `str.split` (greeting and signature included), 5 to 8 body sentences, 3 or more paragraphs, exactly one question and it is last, no digits, signature exactly `Soban | Founder, KodoAI`. Subject `Company / topic`.
- Only claims in spec section 3 may appear in any email. No client names, no "we've worked with", no "we work with", no result, no number, no scarcity.
- First test is `conversion_recovery` only: objective phrase `getting inquiries to a booking`, subject topic `inquiry follow-up`. Any other vector is not drafted.
- Footer (opt-out line, postal address) stays empty by the owner's choice; sending is never blocked on an empty footer.
- The owner approved applying migration 0019 on 2026-11-30 (Task 2). No other migration.

## Review Focus

1. A lead whose vector is not `conversion_recovery` (or is null) is skipped with a console note and stays `selected`, never drafted with the wrong text (Task 4).
2. An owner edit of a Touch 1 changes the tag to `story_edited` or `builder_edited`, and Metrics shows those rows apart; touches with a null tag (all old sends) must not crash the page (Tasks 6, 7).
3. A listed early-release id whose outcome is bounce, replied or do_not_contact, or whose email is a role address, or whose round is at the cap, is never released or created (Task 8).
4. Odd owner names (`"  dana  smith"`, a single word, lowercase) still give a clean greeting `Dana,` (Task 4).
5. A corrupted `recontact_early_release` setting (not a list of strings) falls back to the empty list, so nothing is released by accident (Task 8).

## File Structure

- `gtm/draft.py`: openers, vector phrases, `opener_for`, `render_touch1`, `check_draft`, `run_draft`, `build_followup`.
- `gtm/redraft.py`: becomes "reset to fixed text, keep the arm" (no model).
- `gtm/recontact.py`, `gtm/recontact_pass.py`, `gtm/select.py`, `gtm/settings_store.py`, `gtm/cli.py`: early release.
- `supabase/migrations/0019_touch_opener.sql`: new column.
- `web/lib/openers.ts` (new, pure), `web/lib/actions.ts`, `web/lib/metrics.ts`, `web/lib/metricsData.ts`, `web/lib/types.ts`, `web/lib/jobNames.ts`, `web/app/drafts/page.tsx`, `web/app/metrics/page.tsx`.
- `scripts/replace_old_touch1.py` (new, one-off).
- Text: `MedSpa/*.md`, `gtm/data/signal_prompt.md`, delete `gtm/data/draft_prompt.md`, `CLAUDE.md`, `docs/HANDOFF.md`, `docs/strategy/email-strategy.md`.

---

### Task 1: Rules text (no code)

**Files:** Modify `MedSpa/KodoAI-Cold-Outreach-Writing-Rules.md`, `MedSpa/KodoAI-Med-Spa-ChatGPT-Operating-Guide.md`, `MedSpa/Med-Spa-Touch-1-Research-Master-Prompt.md`, `MedSpa/MedSpa-Project-Memory.md`, `MedSpa/medspa-three-touch-playbook.md`, `MedSpa/Med-Spa-Follow-Up-Master-Prompt.md`, `gtm/data/signal_prompt.md`.

**Interfaces:** Produces the exact opener texts in `MedSpa/KodoAI-Cold-Outreach-Writing-Rules.md` under a heading `## Touch 1 openers (2026-11-30)`; Task 4 has a test that reads that file.

- [ ] **Step 1:** In each `MedSpa/` file, delete the named-client credibility line, the "approved client names" table, section 8b and every "Bluegile portfolio verifies" statement. Replace the "Decisions now governing" paragraph on credibility with the truth rule: no claim about past work, clients or results unless the owner confirmed it in writing in that file; the owner-confirmed facts are listed in spec section 3.
- [ ] **Step 2:** In `KodoAI-Cold-Outreach-Writing-Rules.md` add the heading above with the two openers copied verbatim from spec 5.1 (placeholder `{First}`), the vector phrase table (one row: `conversion_recovery`), and the Touch 2 and Touch 3 texts (Touch 3 per spec 5.4 option B). Replace the stale results statement in `MedSpa-Project-Memory.md` with: some replies were not interested, the test is ongoing, no totals.
- [ ] **Step 3:** In `signal_prompt.md` add one line: the signal and the handoff are private call prep and are not stated in Touch 1. Do not edit sent history.
- [ ] **Step 4:** Verify: `grep -rn "Rolls-Royce\|Saudi Aramco\|Patagonia" MedSpa gtm/data` returns nothing. Expected: no output.
- [ ] **Step 5:** Commit: `git add MedSpa gtm/data/signal_prompt.md && git commit -m "docs: remove the named-client line, add the two openers and the truth rule"`.

### Task 2: Migration 0019 (touches.opener)

**Files:** Create `supabase/migrations/0019_touch_opener.sql`.

**Interfaces:** Produces column `touches.opener text null`, values `story`, `builder`, `story_edited`, `builder_edited`.

- [ ] **Step 1:** Write the file: a comment line pointing to spec 5.2, then `alter table touches add column if not exists opener text check (opener in ('story','builder','story_edited','builder_edited'));`.
- [ ] **Step 2:** Apply it (owner approved 2026-11-30): `set -a; . ./.env; set +a`, then psql through the Tokyo pooler as in `docs/HANDOFF.md` section 0(c) (host `aws-0-ap-northeast-1.pooler.supabase.com`, port 5432, user `postgres.alvxsbnfthvaiquhytig`, password from `SUPABASE_DB_PASSWORD`, `-v ON_ERROR_STOP=1 -f`). Do not echo the password.
- [ ] **Step 3:** Verify: `select column_name from information_schema.columns where table_name='touches' and column_name='opener'` returns one row. Add `opener: string | null` to the `Touch` type in `web/lib/types.ts`.
- [ ] **Step 4:** Commit the migration and `web/lib/types.ts`.

### Task 3: `check_draft` without client names

**Files:** Modify `gtm/draft.py` (`check_draft`, constants), `tests/test_draft.py`.

**Interfaces:** Produces `check_draft(text: str, touch_no: int = 1) -> list[str]` with new code `past_work_claim` and without `missing_credibility`, `client_count`, `unapproved_client`, `credibility_repeated`. Produces test fixtures `STORY` and `BUILDER` in `tests/test_draft.py` (exact texts of spec 5.1 with name `Dana`), imported by later tasks' tests.

- [ ] **Step 1:** Replace the `GOOD` fixture with `STORY` and `BUILDER`. Tests: `test_story_and_builder_pass` (both `== []`), `test_both_openers_are_inside_the_word_and_sentence_limits`, `test_old_credibility_line_is_flagged` (text containing `We've worked with Rolls-Royce, Saudi Aramco and Patagonia.` returns `past_work_claim`), `test_past_work_claim_is_checked_in_touch_2_and_3` (parametrized phrases `we work with`, `worked with`, `our clients`, `Patagonia`), `test_touch_3_goodbye_passes_check` (text of spec 5.4 B with objective `getting inquiries to a booking`, touch_no 3, `== []`). Keep the existing parametrized rule-violation tests, rewritten on `STORY`.
- [ ] **Step 2:** Run `tests/test_draft.py -k "pass or limits or credibility or past_work or goodbye"`: expected FAIL.
- [ ] **Step 3:** Implement: delete `APPROVED_CLIENTS` and the credibility block; add `BLOCKED_NAMES` (the 12 old client names) and a regex for `we've worked with|we work with|worked with|our clients|clients like|customers like`; one `past_work_claim` code for any match in any touch. Keep every other rule. Delete `test_approved_clients_are_pinned_to_the_master_prompt`.
- [ ] **Step 4:** Run the same tests: expected PASS. Commit `gtm/draft.py tests/test_draft.py`.

### Task 4: Fixed-text drafter

**Files:** Modify `gtm/draft.py`, `gtm/cli.py` (`cmd_draft`), `tests/test_draft.py`. Delete `gtm/data/draft_prompt.md` and the `SYSTEM` read.

**Interfaces:**
- Consumes: `check_draft`, `check_subject`, `STORY`, `BUILDER` from Task 3; column `touches.opener` from Task 2.
- Produces: `ARMS = ("story", "builder")`; `opener_for(lead_id: str) -> str`; `render_touch1(opener: str, first_name: str, company: str, vector: str) -> dict` returning `{"subject", "body", "objective"}` (raises `ValueError` for an unknown opener or vector); `run_draft(db, batch_id, today, only_mailboxes=None, batch_no=None) -> int` (no `llm` parameter); `_store(..., opener: str | None = None)`; `build_followup` Touch 3 per spec 5.4 B.

- [ ] **Step 1:** Tests (pure): `test_render_touch1_matches_the_fixed_texts` (both arms equal `STORY` and `BUILDER` minus the footer), `test_render_rejects_unknown_vector_and_opener`, `test_first_name_edge_cases` (`"  dana  smith"` and `"DANA"` and `"dana"` give greeting `Dana,`; a one-word name works), `test_opener_for_is_stable_and_balanced` (100 fixed ids `f"lead-{i}"`: same answer twice; each arm between 35 and 65), `test_openers_match_the_rules_file` (both texts with `{First}` appear verbatim in `MedSpa/KodoAI-Cold-Outreach-Writing-Rules.md`), `test_touch_3_is_the_goodbye_with_one_question`.
- [ ] **Step 2:** Tests (db, `world` fixture): `test_run_draft_stores_fixed_text_with_opener_tag` (touch has `opener` in `ARMS`, status `drafted`, no `llm` argument), `test_run_draft_skips_a_lead_outside_the_test_vector` (vector `capacity` and `None`: no touch, lead stays `selected`, stderr says why), `test_run_draft_appends_the_footer_when_set`. Update the other `run_draft` tests to the new signature; delete tests that only covered the model path (retry, give-up, empty answer, instruction in prompt).
- [ ] **Step 3:** Run: expected FAIL (`opener_for` undefined).
- [ ] **Step 4:** Implement the functions above. `opener_for`: parity of `hashlib.sha256(lead_id.encode()).digest()[0]`. `render_touch1`: the exact texts of spec 5.1 as constants, subject `f"{company} / inquiry follow-up"`, objective `getting inquiries to a booking`; first name = first word of `owner_name`, `.strip().capitalize()`. `run_draft`: for each eligible lead keep the existing blocklist and mailbox logic, skip non-`conversion_recovery` vectors with `_skip(lead, ...)`, render, run `check_draft` and `check_subject` as a safety net (problems make the touch `held`), store with `opener=opener_for(lead["id"])`. Update `cmd_draft` (no `complete_json`). Remove `draft_touch1`, `_prompt`, `SYSTEM` (callers: `gtm/redraft.py`, rewritten in Task 5).
- [ ] **Step 5:** Run `tests/test_draft.py` under the pytest lock: expected PASS (redraft tests may fail until Task 5; do not run them yet). Commit `gtm/draft.py gtm/cli.py tests/test_draft.py` and the deleted `gtm/data/draft_prompt.md`.

### Task 5: Redraft becomes "reset to the fixed text"

**Files:** Modify `gtm/redraft.py`, `gtm/cli.py` (parser and `cmd_redraft`), `tests/test_redraft.py`, `web/lib/actions.ts` (`redraftBatch`), `web/app/drafts/page.tsx`, `web/lib/jobNames.ts`.

**Interfaces:** Produces `run_redraft(db, batch_id: str, today: date) -> int` (no `llm`, no instruction; leaves `batches.draft_instruction` alone) and `redraftBatch(batchId: string)` enqueueing `["--batch", batchId]`.

- [ ] **Step 1:** Rewrite `tests/test_redraft.py`: keep `test_redraft_leaves_approved_and_sent_alone`, `test_stopped_and_blocked_leads_get_no_change`, the edit-during-run guards; add `test_reset_restores_the_fixed_text_and_keeps_the_arm` (a `held` touch with tag `story` and garbage body returns to the story text, status `drafted`, `approved_at` null), `test_reset_of_an_edited_touch_clears_the_edited_suffix` (`builder_edited` becomes `builder`), `test_reset_assigns_an_arm_when_the_tag_is_null`. Delete the instruction, model, budget and spend tests.
- [ ] **Step 2:** Run: expected FAIL. Implement by rendering with `render_touch1` and keeping the equality guards of the current code. Update the CLI parser (`redraft --batch ID` only).
- [ ] **Step 3:** Web: drop the instruction input, the `instructions` state and the "Last regenerate instruction" line from `app/drafts/page.tsx`; the button reads `Reset unapproved drafts to the fixed text` and its confirm text says approved drafts are left alone. Update `jobNames.ts` (`redraft`: name `Reset drafts to the fixed text`). Verify: `cd web && npx tsc --noEmit` prints no errors.
- [ ] **Step 4:** Run `tests/test_redraft.py` and `tests/test_draftcheck.py` under the lock: expected PASS. Commit the touched paths.

### Task 6: Tag becomes "edited" when the owner edits Touch 1

**Files:** Create `web/lib/openers.ts`, `web/scripts/openers_unit.mts`. Modify `web/lib/actions.ts` (`saveDraftEdit`).

**Interfaces:** Produces `editedOpener(opener: string | null, touchNo: number, oldBody: string, newBody: string): string | null` and `openerLabel(opener: string | null): string` (`story` → `Story`, `builder` → `Builder`, `story_edited` → `Story, edited by owner`, `builder_edited` → `Builder, edited by owner`, `null` → `Before this test (old template)`).

- [ ] **Step 1:** Unit script asserts: unchanged body keeps the tag; changed Touch 1 body gives `*_edited`; an already `*_edited` tag stays; null stays null; touchNo 2 and 3 never change the tag; labels as above. Run `cd web && npx tsx scripts/openers_unit.mts`: expected FAIL.
- [ ] **Step 2:** Implement `openers.ts`. In `saveDraftEdit`, read `opener,touch_no,body` for the touch, compute `editedOpener`, and include `opener` in the same update.
- [ ] **Step 3:** Run the unit script and `npx tsc --noEmit`: expected PASS. Commit.

### Task 7: Metrics "By opener"

**Files:** Modify `web/lib/metrics.ts`, `web/lib/metricsData.ts`, `web/app/metrics/page.tsx`, `web/scripts/metrics_unit.mts`.

**Interfaces:**
- Consumes: `openerLabel` (Task 6), the `cohort(leads, touches)` helper in `metrics.ts`.
- Produces: `TouchRow.opener: string | null`, `LeadRow.round: number | null`, `OpenerRow = { opener: string | null; round: number; leads: number } & Cohort`, `byOpener(leads: LeadRow[], touches: TouchRow[]): OpenerRow[]` (one row per opener and round, built from each lead's sent Touch 1; test leads dropped like the other tables).

- [ ] **Step 1:** Add cases to `metrics_unit.mts`: two arms get separate rows; `story_edited` is its own row; null opener is one row labelled old template; round 2 leads are separate from round 1; a lead with no sent Touch 1 is absent; counts per row equal `cohort` of that group. Run `cd web && npx tsx scripts/metrics_unit.mts`: expected FAIL.
- [ ] **Step 2:** Implement `byOpener`; add `opener` to the touches select and `round` to `LEAD_SELECT` in `metricsData.ts`; add a "By opener" table to the page after the Angles table, with the count visible in every cell (`kOf(sent, leads)` style) and a one-line note: "Small numbers: judge by what replies say, not only by counts."
- [ ] **Step 3:** Run the unit script under the plain shell, `TZ=Asia/Karachi` and `TZ=America/Los_Angeles`, plus `npx tsc --noEmit`: expected PASS in all. Commit.

### Task 8: Early re-contact of the Batch 03 contacts (spec 5.8)

**Files:** Modify `gtm/recontact.py`, `gtm/recontact_pass.py`, `gtm/select.py`, `gtm/settings_store.py`, `gtm/cli.py`, `tests/test_recontact.py`, `tests/test_recontact_pass.py`, `tests/test_settings_store.py`, `docs/superpowers/specs/2026-11-26-recontact-policy-design.md` (a note only).

**Interfaces:**
- Produces: setting `recontact_early_release` (default `[]`, valid only as a list of strings, else the default); `_clear(row, today, days, max_rounds, early=frozenset())`, `released_keys(..., early=frozenset())`, `clear_rows(..., early=frozenset())` (a row whose `id` is in `early` skips the days test only); `run_recontact(db, pool, limit, confirm, today, only_source_ref: str | None = None)`; `release_early(db, source_ref: str, confirm: bool, today: date) -> dict[str, int]`; CLI `release-early --source-ref REF [--confirm]` and `recontact --only-source-ref REF`.

- [ ] **Step 1:** Pure tests in `test_recontact.py`: `test_early_id_skips_only_the_days_test`, `test_early_id_with_a_bounce_replied_or_dnc_outcome_stays_blocked`, `test_early_id_with_a_permanent_suppression_key_stays_blocked`, `test_round_cap_still_applies_to_early_ids`, `test_an_id_not_listed_is_unchanged`. Settings test: `test_early_release_falls_back_to_empty_for_a_bad_value` (`"x"`, `[1]`, `None`).
- [ ] **Step 2:** Db tests in `test_recontact_pass.py` (fixtures create their own `TEST_` ledger rows and leads): `test_early_row_is_created_enriched_without_calling_hunter_or_needing_allowance` (patch `verify_lead` to fail the test if called; allowance 0; `email_source` is `history-delivered`, `round` 2), `test_early_row_with_a_role_email_is_skipped_as_role_email`, `test_a_non_early_row_still_needs_the_allowance`, `test_only_source_ref_limits_the_candidates`, `test_release_early_dry_run_writes_nothing`, `test_release_early_confirm_lists_only_clear_non_role_rows_and_is_idempotent`. Run: expected FAIL.
- [ ] **Step 3:** Implement. `_clear`: `old = row.get("id") in early or _old_enough(...)`. `_world` and `select._released_blocklists` read the setting (select adds `id` to its ledger columns). In `run_recontact`: `HIST_COLS` gains `source_ref`; filter by `only_source_ref`; require allowance only when the filtered list holds a non-early candidate (still before any write); for an early row skip `verify_lead`, set `verified = True` and `email_source = "history-delivered"`; `_skip` returns `role_email` for an early row with a role address. The dry run counts only non-early rows in "would verify". `release_early` selects ledger rows of that `source_ref` with outcome in `CLEAR_OUTCOMES`, round below the cap, non-role email; with `--confirm` it writes the sorted union with the stored list through `set_setting`; the dry run prints counts.
- [ ] **Step 4:** Run `tests/test_recontact.py tests/test_recontact_pass.py tests/test_settings_store.py tests/test_select.py` under the lock and `PYTHONPATH=. uv run python scripts/recontact_parity.py`: expected PASS and `flag-off _blocklists equals the legacy function (OK)`. Add a note under section 12 of the recontact design: amended 2026-11-30, an owner-listed early release skips the days test and the Hunter re-check for listed ledger ids only (see the Touch 1 design, 5.8). Commit.

### Task 9: Replace the unsent old-text Touch 1 drafts (one-off)

**Files:** Create `scripts/replace_old_touch1.py`, `tests/test_replace_old_touch1.py`.

**Interfaces:** Produces `replace(db, confirm: bool, today: date) -> dict[str, int]` (keys `replaced`, `cancelled_other_vector`, `left_alone`); CLI `uv run python scripts/replace_old_touch1.py [--confirm]`, dry run by default.

- [ ] **Step 1:** Db tests (`TEST_` rows): an `approved` Touch 1 containing `We've worked with` on a conversion_recovery lead becomes `drafted`, `approved_at` null, new text, `opener` set; a `sent` and a `sending` touch are untouched; a `drafted` old-text touch on a `capacity` lead becomes `cancelled` and its lead goes back to `selected`; a touch without the old line is untouched; the dry run changes nothing and returns the same counts.
- [ ] **Step 2:** Run: expected FAIL. Implement over touches with `touch_no` 1, status in `drafted, held, edited, approved, scheduled`, body containing `We've worked with`. The owner re-approves replaced drafts in the UI.
- [ ] **Step 3:** Run the new test file under the lock: expected PASS. Run the script once as a dry run against the real database and keep the counts for the owner; do NOT run `--confirm` (the owner approves the new text first). Commit.

### Task 10: Final checks and docs

**Files:** Modify `CLAUDE.md`, `docs/HANDOFF.md` (section 0 status line and first steps), `docs/strategy/email-strategy.md`; update memory `project-email-strategy.md`.

- [ ] **Step 1:** Run the whole suite once under the lock: `uv run pytest -q`: expected all pass. Run `cd web && npx tsc --noEmit` and every `*_unit.mts` touched.
- [ ] **Step 2:** Sweep: `grep -rn "Rolls-Royce\|APPROVED_CLIENTS\|draft_prompt.md" --include=* . --exclude-dir=node_modules --exclude-dir=.worktrees --exclude-dir=graphify-out --exclude-dir=.git --exclude-dir=.next` shows hits only in the design and plan docs and history notes.
- [ ] **Step 3:** Open `/drafts` and `/metrics` in a logged-in browser (the owner logs in; if blocked, say so): the Reset button text, no instruction box, the "By opener" table with old-template and round rows, no console errors. Check the Settings page still loads with the new list setting.
- [ ] **Step 4:** `docs/strategy/email-strategy.md`: mark the strategy decided and link the spec and this plan. CLAUDE.md: replace the Touch 1 shape and the credibility rule with the new facts (two fixed openers, `touches.opener`, `release-early`, `recontact --only-source-ref`). At the very top of `docs/HANDOFF.md` add one sentence: notes dated before 2026-11-29 are history and section 0 wins. HANDOFF section 0: status line and first steps (owner approves new text, replaces old drafts, approves leads, starts sending himself; `recontact_on` is the owner's switch). Commit all by path. Do not push or deploy.
