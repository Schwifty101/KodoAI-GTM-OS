Last checked: 2026-12-13 (archive, not kept up to date)

# Assistant rulings from the 2026-11 build

Moved from the old HANDOFF section 6. History only. The current rules are in CLAUDE.md. Short owner decisions are in [../HANDOFF.md](../HANDOFF.md).

## Rulings (every "Ruling:" line from the ledger, with cost if wrong)
History only; the current rules are in CLAUDE.md, Sending.
Ledger source: `.superpowers/sdd/2026-11-09-kodoai-gtm-os/progress.md` (git-ignored; copied here). Where the ledger gave no cost, it says "none stated".

| # | Ruling | Cost if wrong |
|---|---|---|
| Setup | Work on a branch in place, not a worktree (`.env` is git-ignored; user chose native execution). Branches since merged to main | None |
| Pre-flight | Settings also gets `pause_bounce_rate` (0.03) and `pause_min_sends` (20) because thresholds were to be "in config" | None stated (later recalibrated to 0.05/40 in `.env`) |
| Pre-flight | Add `list_replies(svc, since)` to gmail.py in T15 | None stated (became `thread_messages`/`recent_bounces`) |
| Pre-flight | T13/14/15 take `gmail_for: Callable[[str], Resource]` because there are many mailboxes | None stated |
| T1 | Applied migration via the plugin_supabase MCP to project alvxsbnfthvaiquhytig (verified empty first; same project as SUPABASE_URL) | None, tables new and empty |
| T1 | venv resolved to Python 3.14 though the plan says 3.12; unpinned | Minor version drift |
| T2 | Apify rejects `maxTotalChargeUsd` below $0.50, so tile runs cut from 4 to 2 to stay under the $2 cap | Coverage comparison uses 2 tiles not 4 |
| T7 | Optimised scrape queries (ran A2, $0.6304): on-ICP rule = categories-list-or-name; default queries "med spa","aesthetics clinic","botox" without categoryFilterWords | Query set tuned on one tile of one metro |
| T8 | Added `leads.categories text[]` and `leads.closed` (migration 0002) | Two extra columns |
| T8 | `run_actor(run_input) -> (items, usd)` injected; Apify key picked by most remaining free budget (min cap $0.50) | None |
| T9 | Duplicate-domain winner = place with most reviews (plan said "keep first") | A different sibling location is kept |
| T9 | A lead with no state passes `not_us` (scrape is already countryCode=us) | None stated |
| T9 | Brand repeated >=3 times in a batch is a chain (threshold is a guess; chains.txt seeded with 8 chains) | None stated |
| T9 (correction) | Measured cleaning survival is ~63%, not the 80% first written in funnel.md; fixed there | n/a |
| T10 | Finders take the lead row (domain+name+city), not a bare domain (business-match guard needs the name) | Tests changed |
| T10 | Built `gtm/llm.py` early with Groq `Throttle` (8K tokens/min); T11 reuses it | None (reused) |
| T10 (superseded 2026-11-11) | Default finder order was `site,search,hunter`; now `site,search,research,prospeo`, `hunter` and `harvest` opt-in (measured, section 7) | Credits wasted on Domain Search if re-added |
| T10 | Added `gtm/search.py` (Serper) and `gtm/owner_search.py` after Soban suggested "owner of <domain>" search | None stated |
| T11 | v1 evidence is the lead's own website only (Apify review text is an add-on not scraped); 0/6 dated signals, so mostly relevance-led | Thin personalisation until a social/search source is added |
| T11 | `signal_prompt.md` is a condensed copy of MedSpa Touch-1 sections 4-5 (full 26 KB won't fit Groq's 8K tokens/min); a test pins the three vector names | Drift if the MedSpa file changes |
| T11 | `is_decision_maker` follows MedSpa section 3 (adds COO, executive director; franchise titles hard stop) | A franchise owner with real authority is skipped |
| T11 | MedSpa allows day spas and Canada but Soban's chat instructions exclude both and win by section 1 authority order | None stated |
| T12 | Added `leads.select_reason` (migration 0003) | None stated |
| T12 | A lead failing a non-suppression rule stays `signalled` with `reject_reason` (re-evaluated next run); suppressed leads become `suppressed` | Failed leads re-checked each run (no model calls) |
| T12 | `contacted`/`suppressed` sets hold lowercase emails AND domains so one entry blocks a company (MedSpa: one Touch 1 per company) | None stated |
| T12 | Platform-contradiction screening is not in code; Review page shows detected platform | Operator must eyeball it |
| T13 | Migration 0004 adds `touches.subject/body/objective` | None stated |
| T13 | Touch 2/3 are filled templates, no model; objective is a noun phrase the model writes with Touch 1 | None stated |
| T13 | Touch 1 word count includes greeting and signature (45-70); Touch 2/3 exclude them (10-35, 15-40) | None stated |
| T13 | `run_draft`/`run_followups` take `gmail_for` | None stated |
| T13 | Footer values appended AFTER checks so they never count toward word limits | None stated |
| T13 (limit) | `check_draft` is mechanical only; cannot verify the model's signal/handoff sentence is faithful to evidence, so drafts stay in Gmail for review | Operator must read drafts |
| T14 | Send is dry-run unless `--confirm` | None stated |
| T14 | Complaints are not detectable via Gmail API in v1; pause uses bounce rate only | A spam-complaint pause relies on the operator noticing |
| T14 | Ramp defaults 10/+5/cap 40 per Soban's gate answer (since overridden in `.env`) | None stated |
| T14 | Follow-ups sort before new leads when allowance is short; held (not cancelled) when another lead at the same company was already emailed | None stated |
| T15 | gmail.py gained `parse_message`/`thread_messages`/`recent_bounces`; bounces found by searching mailer-daemon mail | None stated (live behaviour unverified) |
| T15 | `bounce` is a sixth reply kind (apply sets `bounced`) | None stated |
| T15 | Opt-out suppresses the lead's address, the replier's address and the BUSINESS domain, never a free-mail domain | None stated |
| T15 | `new_text()` strips quoted history so our own footer ("stop") cannot cause a false opt-out | None stated; see deferred quote-cut bug |
| T15 (limit) | An auto-reply is re-seen each run; a real reply saying "out of office" is misread as `auto_reply` | Operator should skim replies |
| T16 | Browser-only app (supabase-js + publishable key + operator session), no server components; email-link login, optional password | None stated |
| T16 | RLS verified with a minted one-off session (generate_link + verifyOtp) | None |
| T17 | Write actions live in `web/lib/actions.ts`, verified by `verify.mts` (secret key only in that dev script) | None |
| T18 | Outreach page = read plus 3 DB writes (clear pause, mark outcome, mark booked); no send button, no draft editing (a DB copy of the body would diverge from the Gmail draft; true until Plan 4) | None stated |
| T18 | Sent-today and sequence tracker computed from touches in the browser; ramp allowance not shown (ramp numbers live in Python settings) | None stated |
| T19 | `batch_metrics` reports Hunter in credits, not USD (no plan priced) | A dollar figure appears once a plan is chosen |
| T19 | Funnel columns count leads that reached each stage from surviving data (one status per lead, no stage timestamps); operator-`rejected` counts as past cleaning, rule-`rejected` does not | None stated |
| T19 | View is `security_invoker` so RLS applies; test proves signed-out read returns nothing | None |
| T19 | Deleted four empty "Metrics TX 2026-11-10" batches left by its own failed fixture; fixture now always cleans up | None |
| Final | Fixed gtm/data untracked (stale `data/` gitignore rule hid the prompts and chains; fresh clone failed at import) | Fixed |
| Final | RLS migration 0005 pending Soban's confirmation: only Soban can approve (reviewer graded it Critical before real data). **Resolved 2026-11-10**: applied; only `operator_only` policies remain; `rls_intruder.mts` passes | Resolved |
| Import | `assign_mailbox`/`run_draft` take an optional mailbox restriction (`gtm draft --mailbox ADDR`) because the real soban@kodoai.xyz row now exists and tests must not pick it | None stated |
| Final | Fixed test cleanup that deleted production suppression rows (wiped 6 imported rows; also could wipe real opt-outs). Now `tests/support.py purge_test_suppression` deletes only the tests' own addresses; importer reason is `notion-bounce`. 6 rows restored; suppression = 434 after a full reply+send test run | Fixed |


