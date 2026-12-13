# KodoAI Cold Outreach Writing Rules

Final as of October 10, 2026; Touch 1 openers, Touch 3 and the truth rule updated November 30, 2026. For the MedSpa project.

Status: finalized to Soban's decisions in this chat. These rules support the four updated governing files. They do not authorize sending an email without approval or override duplicate, DNC, evidence, platform or logging requirements.

## Decisions now governing this project

Keep the relevance-led fallback. Web research cannot reveal every internal project. When no current signal is observed, test priority through a sourced, observed handoff that meets the full relevance-led gate.

Soban does not have client examples to ground this campaign's demand assumptions. A KodoAI client, case study or prior buyer-confirmed project is not a prerequisite for cold outreach. Research can establish a specific reason to ask without establishing intent to buy.

Truth rule (November 30, 2026): no email makes a claim about past work, clients, customers or results unless the owner confirmed it in writing in this file. The confirmed facts are the list under “Confirmed facts” in the next section, and nothing outside that list may be stated or implied. The earlier line naming enterprise clients (“We've worked with ...”) was removed everywhere because the owner confirmed that work was done by someone else at other employers. KodoAI has no med-spa client examples, and no email may imply otherwise.

Use sourced evidence of other providers serving a workflow to choose market and offer opportunities to test. Treat this as market-level context. Keep the individual buyer's priority unconfirmed until the buyer supplies evidence.

Every email ends with exactly one question. Touch 3 is a plain goodbye with one question about the original objective.

## Touch 1 openers (2026-11-30)

Touch 1 is one of two fixed texts (story and outcome; builder was retired on 2026-12-08, see below). Each lead gets one of them when its Touch 1 is drafted, split near 50/50 inside each batch. Do not rewrite, reflow or add to the text. Neither opener states a fact about the lead's business: the dated signal and the observed handoff stay in the research record as private call prep and are not stated in Touch 1. `{First}` is the lead's first name. The footer (opt-out line, postal address) is added by the system when set. Design and reasons: `docs/superpowers/specs/2026-11-29-touch1-rewrite-design.md`.

### Confirmed facts (the only things an email may say about Soban)

- Soban is the founder of KodoAI.
- He builds custom AI systems.
- KodoAI builds custom AI systems that answer new inquiries fast, including after hours (owner confirmed 2026-11-29).
- KodoAI builds custom AI systems and software (AI call agents, an operating system, ad automations, agentic pipelines). It is not med-spa specific. There is no med-spa client and no result.
- He built an inquiry and intake system (an “operating system”) for a firm. It is delivered and in use: one system runs inquiries and intake for a firm and is in use there. He does not want the firm named or called a law firm in med-spa emails; say “a firm” or “service businesses”. Say “in use”, not “daily”.
- As a customer he inquired about a treatment at a clinic, got a call back a month or two later (so “more than a month later” is true) and had lost interest by then. He also booked a car-detailing service, was called the next day, agreed a Sunday slot and the provider did not show up. Only the first story is used in Touch 1.
- KodoAI builds custom AI systems that reply to new inquiries fast, including after hours, so more of them turn into booked appointments (owner confirmed 2026-12-08; written as two sentences to meet the 5-sentence minimum). No number, percentage or guarantee goes with it.
- Not allowed: any named client or company, any “we've worked with” or “we work with”, any med-spa experience, any founding-partner hook, any number, percentage or guarantee of a result.
- ChatGPT's competitor list and its market claims are unverified and are not used.

### Opener A, “story”

```
{First},

I'm Soban, founder of KodoAI. I once asked a clinic about a treatment and got a call back more than a month later. I'd lost interest by then.

I build custom AI systems that answer new inquiries fast, including after hours.

Is getting inquiries to a booking something you're working on right now?

Soban | Founder, KodoAI
```

### Opener B, “outcome” (2026-12-08, replaces “builder” for new leads)

```
{First},

I'm Soban, founder of KodoAI. I build custom AI systems. They reply to new inquiries fast, including after hours, so more of them turn into booked appointments.

I build around the handoff between an inquiry landing and someone booking.

Is that something you're working on right now?

Soban | Founder, KodoAI
```

### Retired opener, “builder” (2026-11-30 to 2026-12-08; touches already tagged builder keep it)

```
{First},

I'm Soban, founder of KodoAI. I build custom AI systems. One runs inquiries and intake for a firm and is in use there.

I build around the handoff between an inquiry landing and someone booking.

Is that something you're working on right now?

Soban | Founder, KodoAI
```

Opener A (story) is about 58 words and B (outcome) about 52, inside the 45 to 70 limit (counted with `str.split`, so the `|` in the signature counts). Both have 5 sentences in the body.

### Objective phrase and subject topic per vector

| Vector | Objective phrase | Subject topic |
|---|---|---|
| `conversion_recovery` | getting inquiries to a booking | inquiry follow-up |

The subject keeps the shape `Company / topic`, for example `Company / inquiry follow-up`. This first test uses the `conversion_recovery` vector only. The other vectors have no text yet and are not drafted in this test.

### Touch 2 (Day 3) and Touch 3 (Day 7)

Touch 2:

```
{First},

Is getting inquiries to a booking something you're working on right now, or is it not a priority?

Soban
```

Touch 3, a plain goodbye with no claim and no scarcity:

```
{First},

I'll stop writing after this one. Is getting inquiries to a booking worth revisiting later, or should I close it out?

Soban
```

## Touch 1: the five rules

Source: Soban's reference “5 Rules for Good Cold Emails,” adapted for KodoAI. They shaped the two openers above and govern the order and length of Touch 1 only. The openers are the text; the truth rule and the confirmed facts above govern every claim. Every evidence and offer restriction elsewhere still applies.

| # | Rule | How it applies to a KodoAI Touch 1 |
|---|---|---|
| 1 | 5 to 8 sentences, max | Count the body only, not the subject, greeting or signature; the question counts. The Touch 1 limit of 45 to 70 words excluding subject (greeting and signature included) also applies and binds first, so write about five short sentences of roughly 12 words each. |
| 2 | Lead with who you are and why you're worth talking to | Open with “I'm Soban, founder of KodoAI.” and then only a confirmed fact: the clinic call-back story (opener A) or, in opener B, only what he builds (custom AI systems that reply to new inquiries fast); no firm, client or result is named in either. No named client. Do not mention Bluegile. |
| 3 | Personalize. But stay on topic! | The two openers state no fact about the lead's business, so there is nothing to get wrong. The observed signal and handoff are private call prep and are not stated in Touch 1. |
| 4 | Explain in 1-2 sentences how you think you can help them | The fixed lines: in opener A, “I build custom AI systems that answer new inquiries fast, including after hours.”; in opener B, “They reply to new inquiries fast, including after hours, so more of them turn into booked appointments.” and “I build around the handoff between an inquiry landing and someone booking.” No numbers, guarantees, savings or claims about unobserved performance. |
| 5 | Write like a founder, not an AE | First person, plain words, short sentences, contractions allowed. One question and no meeting or demo ask. Avoid “I wanted to reach out,” “I hope this finds you well,” “touch base,” “circle back,” “quick question,” “reach out,” “synergy,” “leverage,” “best-in-class,” “cutting-edge,” “game-changing,” “unlock,” “empower,” “seamless,” “turnkey,” “pain points” and “solutions” as a vague noun. |

Word budget: the two openers run about 58 (A, story) and 52 (B, outcome) words including greeting and signature.

### Claims in every touch (the truth rule)

Never state or imply:

- a named client or company, or “we've worked with,” “we work with,” “worked with,” “our clients,” “clients like,” “customers like,” “trusted by” or “clients include”;
- a med-spa, aesthetics or healthcare client or experience;
- that any company uses, endorses or referred KodoAI;
- any result, saving, rating, client count, number or promise;
- the name of the firm that uses the intake system, or the words “law firm”;
- Bluegile, SOC2 or other compliance wording, or any pricing.

If a prospect asks about past work or clients, do not answer from memory. Hand the question to Soban.

## Writing rules

| Rule | Apply it this way | Basis |
|---|---|---|
| Start with the buyer's work | Name one booking or operating objective before choosing an AI capability. | RS06, RS09 |
| Keep both outreach lanes | Use a verified current signal when available; otherwise apply the observed-handoff relevance gate. | Soban's decision; governing prompts |
| Keep market evidence separate | Evidence that an offering works elsewhere can guide targeting, but does not prove this buyer's priority. | Soban's strategy; RS11 |
| Do not require your own case study | Qualify this prospect honestly and test its priority; do not invent customer results. | Soban's decision |
| Separate frustration from demand | An awkward journey does not establish an active buying project. | RS07 |
| Make the reason to respond specific | The internal Reason to Respond must explain why this business could care. | Governing guide; RS01 |
| Keep research relevant | Use observations that explain the chosen handoff; omit details included merely to display effort. | RS01 |
| Ask about inferred priorities | The signal and observed handoff are private call prep and are not stated in Touch 1. The fixed question asks about the objective; it never asserts an unconfirmed goal. | Touch 1 prompt; RS05 |
| Check existing options | Staff, native software and workarounds may already complete the exact task. | RS03, RS07; platform screens |
| Describe one capability | Keep KodoAI's capability to the one fixed line in the opener, tied to the vector's objective phrase. | RS06; approved templates |
| Earn interest honestly | Use the confirmed facts only. Never invent credentials, clients, results or an advisor/research pretext. | RS02; project evidence rules |
| Remove defensive sales language | Avoid vague feedback requests, “not selling,” busy-person disclaimers and manufactured urgency. | RS01, RS06 |
| Keep Touch 2 narrow | Same thread, original objective, one question; no new material. | RS01 supports a bump; exact copy is KodoAI's |
| Make Touch 3 a plain goodbye | Say you will stop writing, then ask once whether the same objective is worth revisiting. No selectivity, scarcity or deadline. | Replaces Soban's October 2 partner-fit decision (November 30) |
| Learn from actual responses | Use what buyers say and do to refine targeting; do not treat silence, compliments or interest as purchase intent. | RS05, RS08, RS10 |

Use US English, plain conversational language and no em dashes. Avoid generic compliments, fake familiarity, jargon and clinical judgment. Introduce Soban as founder, and describe the capability in the first person as the two openers do (“I build custom AI systems...”). Write like a founder, not an AE (rule 5 above).

Keep one question at the end. Use observed facts in prospect claims; inferred objectives belong in questions; unknowns stay out of claims. Keep the priority-first CTA. Touch 1 keeps 45 to 70 words and the five-rule sentence limit; Touch 2 and Touch 3 keep their word limits.

## Early-stage market selection

Soban calls his strategy the dam/flood approach: investigate what is already working, then test a relevant offering in that opportunity.

Rob's Waves, dams, and rivers discusses how demand can change and later entrants can find opportunity after an initial breakthrough. It is strategic context, not proof that any med-spa market is currently experiencing that pattern. [RS11]

Useful category evidence includes a sourced customer example, a documented implementation or a concrete workflow described by a buyer. Record attribution honestly: a vendor's stated result is a vendor claim unless independently verified. Do not invent KodoAI outcomes from another provider's example.

Category research is optional context for selecting an offer; it creates no new mandatory per-prospect field or gate. It does not make prospect-specific competitor research mandatory. Naming a competitor in an email still requires the existing recent-action conditional.

The prospect relevance case still needs an observed handoff, a business-specific reason to respond and platform screening. Existing options may already work. Neither a market example nor a public growth signal proves an individual buyer needs to switch.

## Current sequence and templates

| Touch | Timing | Copy constraints |
|---|---|---|
| Touch 1 | Day 0 | One of the two fixed openers above: 45–70 words excluding subject, and 5 to 8 sentences in the body. Introduction and a confirmed fact → how I help → priority question. No signal or handoff in the email. |
| Touch 2 | Day 3 | 10–35 words excluding greeting/signature. Same-thread bump using the original objective. |
| Touch 3 | Day 7 | 15–40 words excluding greeting/signature. Same-thread plain goodbye and one direct question about the same objective. |

There is no Touch 4. Replies, bounces, opt-outs, auto-replies and later manual messages stop the scheduled sequence for review.

The exact texts for all three touches are in “Touch 1 openers (2026-11-30)” above. They replace the former signal-led, relevance-led, Touch 2 and partner-fit Touch 3 templates. Touch 2 and Touch 3 make no claim of selection, readiness, scarcity, limited availability or a deadline.

Carry forward the original objective. Adjust its grammar or length without changing the priority being tested. Add no new prospect facts, research, proof points, performance claims, numbers, diagnosis, benefit argument, competitor comparison, trial, asset, meeting or call.

The Touch 1 question has no soft opt-out. Touch 2 may use “or is it not a priority?” and Touch 3 may offer “or should I close it out?” These are touch-specific rules.

## Attribution and standing decisions

| Topic | Standing decision |
|---|---|
| Public research was called a demand hypothesis | Call it a prospect relevance case; no existing KodoAI client is required. |
| Touch 3 used a close-off, then a readiness-based partner-selection line | Replaced November 30, 2026 by a plain goodbye with one question. The partner-selection line implied a selectivity and demand that did not exist. |
| Rob aims to earn conversations; KodoAI asks about priority first | Keep KodoAI's priority-first CTA. A priority reply can lead to a conversation. |
| Rob treats template length as dependent on the reason for interest | Keep KodoAI's word limits as house rules. Do not pad a weak case. |
| Older Rob articles discuss heavier personalization and more channels | Keep manual learning; do not automatically add channels, touches or research-heavy follow-ups. |

Rob's supplied outbound article explicitly instructs an email bump after three days. It does not prescribe KodoAI's exact Touch 2 wording, partner-fit Touch 3, Day 7 timing, three-touch limit or word counts. [RS01]

No more PULL hypotheses and The No Speculation Rule warn against treating a plausible story as demonstrated demand. They do not become a new rule requiring KodoAI to have a client before beginning this campaign. That requirement has been rejected by Soban; use the actual prospect evidence gates. [RS10, RS05]

Rob's reported results are not KodoAI performance evidence or med-spa benchmarks. Reader comments are not Rob's writing rules.

## Sources

Reviewed as primary-source Substack articles. RS01 was supplied in full; relevant sections were checked online. The other ten were reviewed online.

| Code | Article | Published |
|---|---|---|
| RS01 | [The Phenomenology of Cold Outbound](https://thephysicsofstartups.substack.com/p/the-phenomenology-of-cold-outbound) | August 21, 2026 |
| RS02 | [Be weird](https://thephysicsofstartups.substack.com/p/be-weird) | April 11, 2025 |
| RS03 | [How to figure out 0-1 sales](https://thephysicsofstartups.substack.com/p/how-to-figure-out-0-1-sales) | August 8, 2025 |
| RS04 | [Outbound Architecture + Efficiency](https://thephysicsofstartups.substack.com/p/outbound-architecture-efficiency) | June 30, 2023 |
| RS05 | [The “No Speculation” Rule](https://thephysicsofstartups.substack.com/p/the-no-speculation-rule) | August 7, 2026 |
| RS06 | [The physics of sales](https://thephysicsofstartups.substack.com/p/the-physics-of-sales) | August 22, 2025 |
| RS07 | [PULL Points vs. Pain Points](https://thephysicsofstartups.substack.com/p/pull-points-vs-pain-points) | July 17, 2026 |
| RS08 | [From “founder magic” to repeatable sales](https://thephysicsofstartups.substack.com/p/from-founder-magic-to-repeatable) | August 11, 2023 |
| RS09 | [The Demand Lens](https://thephysicsofstartups.substack.com/p/the-demand-lens) | August 14, 2026 |
| RS10 | [No more PULL hypotheses](https://thephysicsofstartups.substack.com/p/no-more-pull-hypotheses) | September 4, 2026 |
| RS11 | [Waves, dams, and rivers](https://thephysicsofstartups.substack.com/p/waves-dams-and-rivers) | July 4, 2025 |

Other reference: Soban's image “5 Rules for Good Cold Emails” (supplied October 10, 2026; author not recorded). Touch 2 and Touch 3 stay in the same founder voice and do not re-introduce KodoAI.

### How to use the research

Keep a specific buyer's work and available options in view. Let real observations earn the question, preserve uncertainty honestly, and revise the playbook from actual responses. The current governing prompts control execution.

