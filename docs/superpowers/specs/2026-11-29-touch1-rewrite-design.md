# Touch 1 rewrite: founder-led openers and a per-lead test

Date: 2026-11-29. Status: DRAFT for the owner's approval. Nothing here is built, sent, approved or deployed.
Source chat: owner session 2026-11-29. Background: `docs/strategy/email-strategy.md`, `MedSpa/KodoAI-Cold-Outreach-Writing-Rules.md`.

## 1. Why

- 0 positive replies from the Notion batches 1 to 3 (218 first emails, 12 bounces, 4 negative, 2 out of office). Those batches used at least three different email formats (modeled figures, competitor comparisons, the October "final" template). Only Batch 03 (30 sends) used the final template. So the history does not test today's template.
- Both negative replies that gave a reason (Notion, Batch 02) rejected something we said about their business: Elite Spa Utah said replies are already instant; Alchemy rejected the competitor comparison. Even an observed website fact can be wrong or stale.
- The current Touch 1 contains "We've worked with Rolls-Royce, Saudi Aramco and Patagonia". The owner confirmed (2026-11-29) that this work was his father's, at other employers. The owner and KodoAI did not do it, and KodoAI is not a Bluegile subsidiary. The line is misleading and must go.
- Rob Snyder's posts (Substack, The Physics of Startups; see sources) say a cold message exists to earn a conversation, needs a reason a stranger would say yes, that name-drops only work when the reader cares, and that "personalisation to show research" can hurt. The old template gave a stranger no reason to reply.

## 2. Goals, non-goals, anti-goals

Goals
- A Touch 1 that is short, plain, founder-led and entirely true.
- A reply that leads to a discovery call (the owner's definition of a good reply).
- Two openers tested at random inside every batch, with results per opener on the Metrics page.
- The same truth rule everywhere: the rules, prompts and checks no longer contain the named-client line.

Non-goals
- No scraper for social profiles or blogs now (parked; the openers use no lead-specific site fact).
- No change to scrape, clean, enrich, select, sending, ramp or recontact logic.
- No law-firm switch (parked as a possible later batch of 100).
- No third opener yet (outcome-first, "Option 3": it reads as a result promise we cannot prove).

Anti-goals (a failure even if it works)
- Any sentence that is not true, or that a reader could take as KodoAI work it did not do.
- Any claim about the lead's business that a reply could contradict.
- Sending, approving leads, switching on sending or recontact from this work.

## 3. Facts the owner confirmed (the only things an email may say about Soban)

- Soban is the founder of KodoAI.
- KodoAI builds custom AI systems and software (AI call agents, an operating system, ad automations, agentic pipelines). Not med-spa specific. There is no med-spa client or result.
- He built an inquiry and intake system (an "operating system") for a law firm. It is delivered and in use. He does not want the firm named or called a law firm in med-spa emails. Wording allowed: "a firm", "service businesses". The owner said "delivered and using"; he has not said "daily", so the email says "in use".
- Owner confirmed 2026-12-14: KodoAI's full offering for a med spa or a law firm is the entire custom AI infrastructure the practice runs on, end to end: lead intake, bookings, operations, rebooking, website, follow-ups and more. The system delivered for the law firm covers that full range and is in use. Profile and long text may say this. Touch 1 and first messages stay on one entry point (inquiry to booking) and still name no client, no result, no number.
- As a customer he inquired about a treatment (clear aligners) and got a call back a month or two later and lost interest. He also booked a car-detailing service, was called the next day, agreed a Sunday slot and the provider did not show up. Only the first story is used in Touch 1.
- Not allowed: any named client, any "we've worked with" or "we work with", any med-spa experience, any founding-partner hook, any result, number or promise.
- ChatGPT's competitor list and its market claims are unverified and not used.

## 4. Approaches considered

1. One opener per batch of 100, compare batches. Rejected: list quality differs by batch, so the comparison is unfair.
2. Pick the opener per lead from research data. Rejected for the test: it confounds opener with lead type, and the research data is thin and sometimes wrong. Possible later, once a winner per segment is known.
3. **Random assignment of two openers inside each batch (picked by the owner).** Same lists, same weeks. Two openers, not three, so each gets about 50 sends per batch of 100 and a result arrives sooner.

## 5. The design

### 5.1 Touch 1 text (fixed, no model call)

Opener A, "story":

```
{First},

I'm Soban, founder of KodoAI. I once asked a clinic about a treatment and got a call back more than a month later. I'd lost interest by then.

I build custom AI systems that answer new inquiries fast, including after hours.

Is getting inquiries to a booking something you're working on right now?

Soban | Founder, KodoAI
```

Opener B, "builder":

```
{First},

I'm Soban, founder of KodoAI. I build custom AI systems. One runs inquiries and intake for a firm and is in use there.

I build around the handoff between an inquiry landing and someone booking.

Is that something you're working on right now?

Soban | Founder, KodoAI
```

Opener A is about 58 words and B about 48 (limit 45 to 70; the count uses `str.split`, so the `|` in the signature counts); both have 5 sentences in the body. B says "One runs..." and not "The latest runs...", and has no "for service businesses", so it claims only what the owner confirmed. Footer (opt-out line, postal address) is appended by the existing `_with_footer` when set.

My calls (the owner can overrule):
- **Touch 1 is filled from the two fixed texts, not written by the model.** Reason: the texts are nearly fixed, so a model adds cost and the chance of an invented claim. Consequence: the "regenerate with an instruction" box has no effect on Touch 1 (the owner edits drafts in place as today).
- **First test uses the `conversion_recovery` vector only.** Read-only count on 2026-11-29: of 80 selected or drafted leads, 77 are conversion_recovery, 3 are capacity, none rebooking. Holding the vector constant means the opener is the only difference. **Leads with another vector are not drafted in this test:** `run_draft` skips them with a console note and they stay `selected` (about 3 of 100, so batch fill is unaffected; `select` and the autopilot are unchanged). They wait for a later test with their own outcome line and phrase.
- **Neither opener states a lead-specific fact.** The signals pass still runs: the dated signal and the observed handoff stay in the database as private prep for the discovery call. They are not in the email. An optional signal line is a later test, not part of this one.
- **Objective phrase is fixed per vector:** conversion_recovery = "getting inquiries to a booking". It feeds Touch 2, Touch 3 and the Metrics label.
- **Subject keeps the existing `Company / topic` shape,** topic fixed per vector: conversion_recovery = "inquiry follow-up".

### 5.2 Assignment and tagging

- Each lead gets opener A or B when its Touch 1 is drafted: alternate A and B in lead-id order within the batch, starting arm chosen by a hash of the batch number. The builder may use a seeded random choice instead if it is simpler; the aim is a near 50/50 split.
- Store the choice on the touch: new column `touches.opener text null` (values `story`, `builder`). **Needs migration 0019; the owner says yes before it is applied.**
- Old touches keep `opener` null. Metrics shows null as "Before the OS / old template".
- **When the owner edits a Touch 1 body** (`saveDraftEdit` in `web/lib/actions.ts`) and the new text differs, the tag becomes `story_edited` or `builder_edited`, because what is sent is no longer the fixed text. Metrics shows edited drafts on their own rows so they do not contaminate the comparison (my call).

### 5.3 Checks (`gtm/draft.py check_draft`)

- Remove: `missing_credibility`, `client_count`, `unapproved_client`, the `APPROVED_CLIENTS` list, and the `credibility_repeated` rule (Touch 2 and 3 still must not repeat any claim).
- Add `past_work_claim`: block "we've worked with", "we work with", "worked with", "our clients", "clients like", "customers like", any approved-client name, in every touch.
- Keep: greeting, exact signature, word range (45 to 70), 5 to 8 body sentences, one question and it is last, no em dash, banned phrases, no offer words (call, demo, trial, audit, meeting), no digits, no Bluegile, no soft opt-out, `bad_subject`.
- Tests in `tests/test_draft.py`, `tests/test_draftcheck.py`, `tests/test_redraft.py` change with the code: both openers pass; each old banned shape fails; the old credibility line now fails.

### 5.4 Touch 2 and Touch 3

- Touch 2 stays: "Is {objective} something you're working on right now, or is it not a priority?"
- Touch 3 is the owner's "goodbye" email. The current text ("We're choosing med-spa partners who are ready to make X a priority this quarter") implies selectivity and demand that do not exist. The owner decides (section 7):
  - A: keep the current text.
  - B (recommended): a plain goodbye that still ends in one question, so `check_draft` needs no exception: "{First},\n\nI'll stop writing after this one. Is {objective} worth revisiting later, or should I close it out?\n\nSoban". No scarcity, no claim.

### 5.5 Metrics

- Add a "By opener" table on `/metrics` (per batch of 100 and in total): sent, bounced, replies, positive replies, calls booked, with a count under each so small numbers are visible.
- No winner is declared automatically. With about 50 sends per opener per batch, only a large gap shows.

### 5.6 Rules files

- `MedSpa/` (Writing Rules, Operating Guide, Touch-1 Master Prompt, Project Memory, playbook, follow-up prompt): remove the named-client line and the section 8b approvals; replace with the two openers, the confirmed-facts list (section 3), and the truth rule: no claim about past work, clients or results unless the owner has confirmed it true in writing in that file. Replace the stale results statement with: some replies were not interested, the test is ongoing, no invented totals. Historical sent emails are not edited.
- `gtm/data/draft_prompt.md`: becomes the home of the two openers and the vector phrases (or is replaced by constants in `draft.py` if the builder finds that simpler; the rules file must still show the exact text).
- `gtm/data/signal_prompt.md`: keep the signal and handoff rules; add a line that they are private prep and are not stated in Touch 1; drop the "credibility" and "approved client" wording if present.
- `docs/strategy/email-strategy.md` and `CLAUDE.md`: update the Touch 1 shape and the line about the named-client check; HANDOFF section 0 gets a short status line.

### 5.7 Sequence of work (after the owner approves this doc)

1. Rules files and prompts (text only).
2. `check_draft`, the fixed-text drafter, the opener tag in code, tests. Migration 0019 only after the owner's yes.
3. Metrics "By opener".
4. Replace every unsent Touch 1 that still has the old text (5 known; the builder counts any others) with the new fixed text, using a one-off script and not the redraft pass. The redraft pass must keep leaving approved drafts alone (`tests/test_redraft.py` pins that). Each replaced draft goes back to `drafted` and the owner re-approves it. The owner approves the new text first. Redraft itself becomes "reset a Touch 1 to the fixed text and keep its arm"; the instruction box is hidden for Touch 1 (my call).
5. Owner approves leads on `/review`, drafts run for the batch, owner samples drafts, bulk approves.

### 5.8 Early re-contact of the Batch 03 leads (owner decision 2026-11-30)

The owner wants the Batch 03 leads that got the old Touch 1 to receive the new Touch 1 as a fresh email, before the 60-day mark. The 60-day rule stays for everyone else.

- Ledger fact (read-only check 2026-11-30): `contact_history` has 32 rows with `source_ref` = `Batch03`: 30 `no_reply` (1 touch sent, round 1) and 2 `bounce`. The ledger stores safe upper-bound send dates of 2026-10-17 to 2026-10-19 (the true send date is 2026-10-12), so the normal rule would release them on 2026-12-16 to 2026-12-18.
- Do not edit the ledger dates: the ledger is evidence, and a bent date would hide a real fact.
- Mechanism: a new setting `recontact_early_release`, a list of ledger ids. In `gtm/recontact.py` a listed id skips the days test only. The outcome test (`no_reply` or `auto_reply`), the reason, the round limit and every "never recontact" rule still apply. A small CLI step writes the list, dry run first: `recontact release-early --source-ref Batch03 [--confirm]`. The 2 bounces are never listed.
- `recontact` gets an `--only-source-ref` filter, so the first run creates round-2 leads for the 30 Batch 03 contacts only, not the 183 others that qualify today.
- Re-check: the normal pass verifies each email with Hunter (0.5 credit each, allowance `recontact_hunter_allowance_credits`, default 0), and the free Hunter credits are spent. Owner decision 2026-11-30: for the listed contacts, delivery replaces the Hunter check. Facts (read-only checks 2026-11-30): all 30 were delivered (none bounced); only 4 of the 30 have `Email Verified` ticked in Notion; 1 of the 30 is a role-style address, which the OS rules never accept, so it is left out (29 contacts). A new lead for a listed id is created `enriched`, with `email_source` showing the email came from a delivered send. The builder lets `recontact --confirm` skip the allowance check for these rows only, never for any other row. Delivery does not cover the wrong-person risk (the address may belong to someone else after 7 weeks).
- Still required: `recontact_on` on (owner), the suppression check, `/review` approval, draft, send.
- The new leads have `round` 2. They are not part of the opener comparison: Metrics shows round 1 and round 2 apart.
- Risk: this touches the logic that blocks repeat contact. Tests: the flag-off parity script still reports equal; a listed id whose outcome is bounce, replied or do_not_contact stays blocked; an unlisted row under 60 days stays blocked.

## 6. Follow-ups and the first real send (plan only; the owner starts sending himself)

Batch 03 follow-ups
- 30 Batch 03 leads got Touch 1 on 2026-10-12 with the old text (including the named-client line). Touch 2 and 3 never went out.
- Sending Touch 2 now means a bump 7 weeks late, in a thread that carries the line we no longer stand behind.
- **Owner decision 2026-11-30: no Touch 2 or 3 into the old threads.** The 30 Batch 03 contacts get the new Touch 1 as fresh round-2 leads through recontact, released early (section 5.8). The 60-day rule stays for all other contacts. The owner turns `recontact_on` on.

First real send, in order
1. Footer: the opt-out line and postal address are empty. Commercial email to businesses in the US is generally covered by CAN-SPAM, which asks for a physical postal address and a working opt-out. This is not legal advice. Recommendation: set both before the first send. The owner decides.
2. Approve leads on `/review` (the owner does this).
3. Run the draft for the batch with the new rules and the opener tag; sample drafts on `/drafts`; bulk approve.
4. Ramp: 20 on the first sending day, then 3 more each day, cap 40 per mailbox (existing rule). The mailbox is `soban@kodoai.xyz`.
5. The owner presses Start sending. Auto-pause at 3 percent bounce over 20 sends stays on. Reading every reply is part of the test.

## 7. Decisions for the owner

1. DONE, the owner confirmed on 2026-11-29 that all four are true. Claims in the two openers: (a) "I build custom AI systems"; (b) "One runs inquiries and intake for a firm and is in use there"; (c) "I build custom AI systems that answer new inquiries fast, including after hours"; (d) the story: "I once asked a clinic about a treatment and got a call back more than a month later. I'd lost interest by then."
2. Fixed text instead of a model for Touch 1 (my call, section 5.1).
3. First test uses conversion_recovery only (my call).
4. DONE, the owner chose B on 2026-11-30: Touch 3 is the plain goodbye with one question (5.4).
5. DONE, the owner decided 2026-11-30: no old-thread follow-ups; re-contact the 30 Batch 03 contacts early with the new Touch 1 (section 5.8). The owner approved on 2026-11-30 that delivery (no bounce) replaces the Hunter re-check for the 29 listed contacts (5.8). The Notion "Email Verified" ticks are stale (owner), so they are not used as evidence.
6. DONE, the owner chose C on 2026-11-30: the footer stays empty (opt-out line and postal address). The owner was told the US commercial-email rules (CAN-SPAM) are generally understood to ask for both; the choice is his and can change any time in Settings. Sending is never blocked on an empty footer (existing rule).
7. Migration 0019 (`touches.opener`): yes or no.

## 8. Test plan

- Unit tests as in 5.3. A test that both opener texts pass `check_draft` with the conversion_recovery phrase. A test that the old Rolls-Royce line fails. A test that `run_draft` skips a non-conversion_recovery lead. A test that editing a Touch 1 body changes its tag to `*_edited`. `tests/test_redraft.py` is rewritten for "reset to fixed text, keep the arm", and still proves approved and sent touches are left alone.
- Assignment test: 100 TEST_ leads in one batch split within 40/60 and never put one opener on 0 leads.
- Metrics: a pure-logic check like `metrics_unit.mts`, run under `TZ=Asia/Karachi` and `TZ=America/Los_Angeles` as today.
- No send, no approval of real leads, no migration without the owner's yes. Tests use `TEST_` rows and the pytest lock.

Pre-committed reading rule (so the result is judged fairly): after about 100 sends per opener, compare replies and positive replies. A positive reply is one that agrees to a call or asks about the offer. If each opener has one positive reply or fewer, the numbers do not separate them; decide from what the replies say and run the next batch.

## 9. Sources

Rob Snyder, The Physics of Startups (Substack), read 2026-11-29: The Phenomenology of Cold Outbound (2026-08-21), Pipeline mega-post (2025-09-20), How to figure out 0-1 sales (2025-08-08), Be weird (2025-04-11), From "founder magic" to repeatable sales (2023-08-11), PULL Points vs. Pain Points (2026-07-17), The physics of sales (2025-08-22). His benchmarks and examples are his own views, not tested rules and not med-spa data. The owner's replies and sends: Notion batches 01 to 03 (Notes fields, read 2026-11-29).

Full reads of his articles (2026-12-13, with article lists and findings): docs/research/snyder/README.md.
