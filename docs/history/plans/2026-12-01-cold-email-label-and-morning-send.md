# Cold Email Label and Morning Send Slots Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every email the worker sends gets the Gmail label "Cold Email", and sends are placed in spaced slots inside 7:00-11:00 lead-local, Mon-Fri.

**Architecture:** `gtm/gmail.py` gains label helpers. `send_scheduled` applies the label to the thread after a successful send (best effort). `schedule_approved` replaces the uniform-random time with sequential per-mailbox slots (2-5 minute random gap) inside the new window. A `label-sent` CLI pass labels the 7 already-sent emails.

**Tech Stack:** Python 3.14, google-api-python-client, Supabase (supabase-py), pytest, Next.js (text only).

**Spec:** `docs/superpowers/specs/2026-12-01-cold-email-label-and-morning-send-design.md`

## Global Constraints

- Label name is exactly `Cold Email`; it exists in the mailbox (id `Label_2929604734425307678` for soban@kodoai.xyz, but never hard-code ids: look up by name).
- Window: Mon-Fri, `7 <= local hour < 11`, lead-local; null or invalid tz = `America/Chicago`.
- Gap between consecutive planned sends of one mailbox: random 2 to 5 minutes, module constants, not a setting.
- Verified live 2026-12-01: `drafts.create` rejects `labelIds` ("Cannot set labels on drafts"), `messages.send` ignores `labelIds`, `threads.modify` needs `gmail.modify`. So the label is applied after the send with `threads().modify`.
- A label failure never changes a touch from `sent` and never blocks sending.
- Ramp (20, +3/day, cap 40), 3% bounce auto-pause, cadence Day 0/3/7, `send_anytime` unchanged.
- Tests never call real Gmail. DB tests use the `TEST_` prefix helpers already in `tests/test_send.py`; one pytest process at a time (`mkdir /tmp/gtm-pytest.lock`). Never run `label-sent --confirm` or `send --confirm` against the real database in tests or agent runs.
- Commits are created only when the owner asks; steps that say "Commit" mean: stage and show the diff, then commit only if the owner has asked in this session. (Owner has not asked yet.)
- CLAUDE.md style: no invented facts, no all-caps in UI text.

## Review Focus

- Label missing from the mailbox: send still succeeds, a warning prints, touch stays `sent` (Task 3 test).
- `now` at 10:58 local: the slot would pass 11:00, so the touch stays `approved` (Task 2 test).
- Saturday/Sunday and a lead with invalid tz string: nothing scheduled on weekend; invalid tz uses Chicago and does not abort (Task 2 tests).
- Stale respread: re-slotted touches never overlap already scheduled slots and keep the gap (Task 2 test).
- DST change day (2026-03-08, America/New_York): 7:00 local still opens the window (Task 2 test).

---

## Waves (parallel dispatch plan)

- Wave 1, in parallel (different files): Task 1 (`gtm/gmail.py`), Task 2 (`gtm/send.py` scheduling), Task 5 (web text and docs).
- Wave 2, in parallel after Task 1 and Task 2 are merged: Task 3 (`gtm/send.py` label call), Task 4 (new `gtm/label_sent.py` and `gtm/cli.py`).
- Wave 3: Task 6 (full verification).

### Task 1: Gmail label helpers and scope

**Files:**
- Modify: `gtm/gmail.py` (SCOPES at line 14, new functions after `send_draft`)
- Test: `tests/test_gmail.py`

**Interfaces:**
- Produces: `LABEL_NAME = "Cold Email"`; `label_id(svc, name: str = LABEL_NAME) -> str | None` (looks up via `users().labels().list`, matches `name` exactly, caches successes per service in a module dict, returns None when absent); `label_thread(svc, thread_id: str, label: str) -> None` (`users().threads().modify(userId="me", id=thread_id, body={"addLabelIds": [label]})`).

- [ ] **Step 1: Failing tests** in `tests/test_gmail.py`. Extend `FakeGmail` with `labels()` (list returns `{"labels": [{"name": "To Follow", "id": "Label_1"}, {"name": "Cold Email", "id": "Label_9"}]}`) and `threads()` + `modify(**kw)` recording a call named `"modify"`. Tests: `test_label_id_finds_cold_email_by_exact_name` (asserts `"Label_9"`), `test_label_id_returns_none_when_label_missing` (fake list without it), `test_label_id_is_cached_per_service` (second call makes no second `list` call), `test_label_thread_adds_the_label_to_the_thread` (asserts call kwargs `id == "thread-1"` and `body == {"addLabelIds": ["Label_9"]}`), `test_scopes_include_gmail_modify` (asserts `"https://www.googleapis.com/auth/gmail.modify" in SCOPES`).
- [ ] **Step 2: Run** `uv run pytest tests/test_gmail.py -q`. Expected: FAIL (names not defined).
- [ ] **Step 3: Implement** the interfaces above; add `gmail.modify` to SCOPES with comment "label sent threads".
- [ ] **Step 4: Run** `uv run pytest tests/test_gmail.py -q`. Expected: PASS.
- [ ] **Step 5: Commit** (see Global Constraints) `feat: gmail label helpers and gmail.modify scope`.

### Task 2: Morning slots (window 7-11, spaced slots)

**Files:**
- Modify: `gtm/send.py` (constants line 22, `in_window`, `window_end`, `pick_send_at` -> `pick_slot`, `schedule_approved`)
- Test: `tests/test_send.py` (update the tests listed below, add new ones)

**Interfaces:**
- Produces: `SEND_START, SEND_END = 7, 11`; `GAP_MINUTES = (2, 5)`; `pick_slot(after: datetime, tz: str | None, rng: random.Random) -> datetime | None` returning `after + uniform(2, 5) minutes` when that instant is still `< window_end` of the lead's local day AND `after` is on a Mon-Fri local day with local hour `>= SEND_START`; else None. `pick_send_at` is removed (no other callers: verify with grep in `gtm/` and `web/`).
- Consumes: existing `in_window`, `window_end`, `_zone`.

- [ ] **Step 1: Failing/updated tests** in `tests/test_send.py`:
  - Update `test_in_window` parametrization to 7/11 bounds (06:59 false, 07:00 true, 10:59 true, 11:00 false, Saturday false).
  - Replace `test_every_send_at_is_inside_the_leads_window` with `test_every_slot_is_inside_the_leads_morning_window`: 50 seeds x 4 tz x 4 dates; asserts `after < slot < window_end(...)` and `2 <= (slot - after).total_seconds()/60 <= 5`.
  - Replace `test_sixteen_oclock_edge_is_excluded` with `test_eleven_oclock_edge_is_excluded`: `after` = 10:58 local returns None when the gap would cross 11:00 (use an rng stub returning 0.0 so gap is exactly 2 minutes -> still None only if >= 11:00; pick `after` 10:59 to make it deterministic).
  - Update `test_null_tz_window_ends_at_sixteen_chicago` -> `test_null_tz_window_ends_at_eleven_chicago`.
  - New `test_schedule_spaces_slots_with_a_gap_per_mailbox` (db): 5 approved touches, tz America/New_York, now 07:00 ET on a weekday; asserts the 5 `send_at` values strictly increase and consecutive differences are 2-5 minutes, all before 11:00 ET.
  - New `test_new_slots_start_after_already_scheduled_ones` (db): one touch already `scheduled` at 08:00 ET, now 07:30 ET: the newly scheduled touch has `send_at > 08:00 ET` plus gap.
  - New `test_slot_past_eleven_leaves_the_touch_approved` (db): now 10:58 local, touch stays `approved`, `send_at` null.
  - New `test_weekend_schedules_nothing`, `test_invalid_tz_uses_chicago_morning_window` (reuse the pattern of `test_an_invalid_tz_falls_back_to_chicago_and_does_not_abort_the_tick`, L329), `test_dst_change_day_opens_at_seven_local` (2026-03-08 07:00 America/New_York is in window).
  - Update the other window-dependent tests listed: `test_outside_window_stays_approved_unless_anytime` (L162), `test_not_yet_due_or_outside_the_window_is_left_scheduled` (L239), `test_stale_scheduled_touches_are_respread_not_sent_back_to_back` (L429: also assert re-slotted `send_at` values keep the 2-5 minute gap and do not collide with other scheduled ones), `test_send_anytime_setting_lets_the_tick_send_outside_the_window` (L616), `test_without_the_send_anytime_setting_a_saturday_tick_sends_nothing` (L624), and any test using `NOW`/`TODAY` constants: move `NOW` to a time inside 07:00-11:00 for the lead tz used (check the module constants near the top of the file).
- [ ] **Step 2: Run** `mkdir /tmp/gtm-pytest.lock && uv run pytest tests/test_send.py -q; rmdir /tmp/gtm-pytest.lock`. Expected: the new and changed tests FAIL.
- [ ] **Step 3: Implement** `pick_slot` and rewrite the slot choice inside `schedule_approved` (`gtm/send.py`): before the loop compute `last = max([now] + [send_at of this mailbox's scheduled touches])` (parse with `datetime.fromisoformat`); for each approved touch in the existing order: if `anytime`, keep `at = now`; elif `immediate and in_window(now, tz)`, keep `at = now`; else `at = pick_slot(max(last, now), tz, rng)` only when `in_window(now, tz)`, else skip (stays approved). On success set `last = at` for non-anytime/immediate cases. A touch whose slot returns None stays `approved`. Remove `pick_send_at`. Update the module docstring comment on `SEND_START, SEND_END` to say the owner chose a morning window on 2026-12-01 (research: docs spec section "Why").
- [ ] **Step 4: Run** the same pytest command. Expected: PASS. Also run `uv run pytest -q -m "not db"` to be sure nothing else imports `pick_send_at`.
- [ ] **Step 5: Commit** `feat: morning send slots 7-11 local with spaced gaps`.

### Task 3: Apply the label after each send

**Files:**
- Modify: `gtm/send.py` (`send_scheduled`, after the status=sent update; imports line 12)
- Test: `tests/test_send.py` (extend the `Gmail` fake at line 548: add `labels()` list and `threads().modify`)

**Interfaces:**
- Consumes: `label_id`, `label_thread` from Task 1.
- Produces: `send_scheduled` output counter `label_failed` (key present only when > 0) and a printed warning `label failed: <exception or "label not found">`.

- [ ] **Step 1: Failing tests** in `tests/test_send.py`: `test_sent_thread_gets_the_cold_email_label` (fake records `modify` with the thread id returned by send and `addLabelIds == ["Label_9"]`), `test_follow_up_touch_labels_its_thread_too` (touch_no 2), `test_missing_label_still_marks_sent_and_warns` (fake list without "Cold Email": touch `sent`, output has `label_failed == 1`), `test_label_api_error_does_not_undo_sent` (fake modify raises: touch `sent`, `label_failed == 1`).
- [ ] **Step 2: Run** the new tests. Expected: FAIL.
- [ ] **Step 3: Implement** a private `_apply_label(svc, thread: str, out: Counter) -> None` in `gtm/send.py` that wraps `label_id` + `label_thread` in try/except Exception, increments `out["label_failed"]` and prints a warning on failure; call it right after the `status: sent` update in `send_scheduled`. Extend the `Gmail` fake and any other fake that goes through `send_scheduled` (search `tests/` for `send_draft` fakes) with `labels()` and `threads().modify`.
- [ ] **Step 4: Run** `uv run pytest tests/test_send.py tests/test_gmail.py -q`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: label sent threads Cold Email (best effort)`.

### Task 4: `label-sent` pass for already-sent emails

**Files:**
- Create: `gtm/label_sent.py`
- Modify: `gtm/cli.py` (new `cmd_label_sent`, parser entry near `tz-backfill` at line 391)
- Test: `tests/test_label_sent.py`

**Interfaces:**
- Consumes: `label_id`, `label_thread` (Task 1), `is_test_lead` (`gtm/send.py`), `fetch_all` (`gtm/db.py`).
- Produces: `run_label_sent(db, svc, confirm: bool = False) -> dict` returning `{"threads": n, "labelled": m, "skipped": k}`. Selects `touches` with `status = 'sent'` and non-null `gmail_thread_id`, excluding test leads, deduplicated by thread id. Dry run (default) labels nothing and counts. With `confirm` it labels each thread via `label_thread`; a per-thread error counts as skipped and does not stop the pass. Returns an error entry (`{"error": "label not found"}`) and does nothing if `label_id` is None. CLI: `label-sent [--confirm] [--mailbox ADDRESS]`, mailbox defaults to the single enabled mailbox; uses `gmail_service(address)`.

- [ ] **Step 1: Failing tests** with a fake db object and fake Gmail (no real Supabase, no real Gmail): `test_dry_run_labels_nothing_and_counts_threads`, `test_confirm_labels_each_sent_thread_once` (two touches same thread -> one modify call), `test_test_leads_are_skipped` (place_id `TEST_x`, `REHEARSAL_x`), `test_one_failing_thread_does_not_stop_the_pass`, `test_missing_label_returns_error_and_labels_nothing`.
- [ ] **Step 2: Run** `uv run pytest tests/test_label_sent.py -q`. Expected: FAIL.
- [ ] **Step 3: Implement** `run_label_sent` and the CLI wiring; print the returned dict.
- [ ] **Step 4: Run** `uv run pytest tests/test_label_sent.py -q` and `uv run python -m gtm.cli label-sent --help`. Expected: PASS and help text. Do not run with `--confirm`.
- [ ] **Step 5: Commit** `feat: label-sent pass for already-sent emails`.

### Task 5: UI text and docs

**Files:**
- Modify: `web/app/send/page.tsx:195`, `web/lib/settings.ts:37`, `CLAUDE.md` (Sending section: Window line and ramp neighbours), `docs/HANDOFF.md` (add a dated entry and the owner steps), `docs/history/handoff-website-and-notion-2026-12-01.md:68` (known gap now fixed).
- Test: `cd web && npx tsc --noEmit` (type check) and the existing unit scripts via `web/scripts/ci-check.sh`.

**Interfaces:** none.

- [ ] **Step 1:** Replace the send page sentence with: "Emails go out Monday to Friday, 7:00 to 11:00 in each lead's local time, a few minutes apart." Replace the settings label text "Mon-Fri 9-16 window" with "Mon-Fri 7-11 window" (keep the rest of the label).
- [ ] **Step 2:** In `CLAUDE.md` change the Window bullet to "Mon-Fri 7:00-11:00 in the lead's local time (null tz = America/Chicago), planned times spaced 2 to 5 minutes apart per mailbox" and add one bullet: every sent thread gets the Gmail label "Cold Email" (best effort, needs `gmail.modify`); `label-sent [--confirm]` labels earlier sends.
- [ ] **Step 3:** In `docs/HANDOFF.md` add a 2026-12-01 entry: what changed, and the four owner steps from the spec (re-consent on the Mac, upload token and restart worker, `label-sent` dry run then `--confirm`, deploy when queue idle).
- [ ] **Step 4:** Run `cd web && bash scripts/ci-check.sh`. Expected: exit 0.
- [ ] **Step 5: Commit** `docs: morning window and Cold Email label`.

### Task 6: Final verification (no code)

**Files:** none.

- [ ] **Step 1:** `uv run pytest -q -m "not db"` -> all pass.
- [ ] **Step 2:** With the lock, `uv run pytest tests/test_send.py tests/test_gmail.py tests/test_label_sent.py -q` -> all pass (db tests clean up after themselves).
- [ ] **Step 3:** `grep -rn "pick_send_at\|SEND_END = 16\|9:00 to 16:00\|9-16" gtm web docs CLAUDE.md --include=* -I | grep -v node_modules` -> no stale references (historic specs under `docs/superpowers` may keep their text).
- [ ] **Step 4:** Whole-branch review by a fresh reviewer against the spec; fix findings.
- [ ] **Step 5:** Report to the owner the four owner steps; do not deploy or send.

## Self-review

- Spec coverage: label (Tasks 1, 3), retro label (Task 4), morning window and gaps (Task 2), UI text and docs (Task 5), owner steps (Tasks 5, 6). Non-goals untouched.
- Types: `label_id`, `label_thread`, `pick_slot`, `run_label_sent` signatures are used identically across tasks.
- Task 2 and Task 3 both edit `gtm/send.py` in different functions, so they run in different waves.
