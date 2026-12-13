# Rob Snyder on cold outbound and email writing: full reads

Read 2026-12-13 from the live Substack (The Physics of Startups). All 18 pages below were readable in full; none was paywalled. Dates are the post dates shown on each page. Summaries are in my own words. Everything he reports (rates, anecdotes) is his own claim, not tested data and not med-spa data.

Method note: pages were read through a fetch tool that returns a model-written summary of each page, not the raw page text. Treat the detail as faithful but second-hand; re-check an exact claim on the page before building on it. His "AI Rob" tool and book are paid and were not read.

Repo context used for comparison: Touch 1 is fixed text. Opener A "story" (clinic call-back story, then "I build custom AI systems that answer new inquiries fast, including after hours", then one question). Opener B "outcome". Touch 2 is one question. Touch 3 is a plain goodbye with one question. No named clients, no claim about the lead's business. Subject shape is `Company / inquiry follow-up`. Cadence Day 0/3/7. Sources: `docs/superpowers/specs/2026-11-29-touch1-rewrite-design.md`, `MedSpa/KodoAI-Cold-Outreach-Writing-Rules.md`.

---

## Part 1. The five assigned articles

### 1. The Phenomenology of Cold Outbound
- URL: https://thephysicsofstartups.substack.com/p/the-phenomenology-of-cold-outbound
- Date: 2026-08-21 (notes from an a16z workshop)

He says most outbound fails because the sender writes about their own goal (a sale or a meeting), and that this goal gets in the way of the reader's. The only job of a cold message is to get a meeting. Every message needs a "cause" (a reason this person would meet a stranger) and must avoid "preventers" (landmines that kill a meeting even when the cause is good). Each reader has a ranked list of what interests them, with a cutoff. Examples of things on such a list: a strong background, an advisor or founding-customer role, a notable investor, a recognisable logo, a hot problem, a 10x return claim. The ranking differs by segment (a famous ex-chief-of-staff means little to small plumbing firms). He lists landmines: "not selling anything", "no pitch", "I know you're busy", "just want your feedback"; polished AI-written copy (he says it gets near-zero replies, no data); and personalisation whose only purpose is to show you did research. He says length, tone and even removing "{firstname}" are downstream of the theory of why they would meet. His email template uses the sender's previous role and company as the subject, a body built on a credential plus an advisory-board style invite, a PS for context, and a bump after 3 days. Rough benchmarks he has seen: email 3 to 5 percent meeting rate ("varies wildly"); cold calls 1 meeting per 50 to 100 dials; LinkedIn 30 to 40 percent accept, about half reply, about half of those meet.

For KodoAI:
- Our message has a "cause" problem. The story opener is closer to "relatable anecdote" than to a hook a med spa owner ranks highly. He lists an unrelated personal anecdote as a weak hook. Treat opener A and B as tests of cause, not as settled.
- Landmine check passes: the current texts have no "not selling", no "I know you're busy", no "quick question". Keep `check_draft` banning these (it already bans similar phrases). Add "not selling", "no pitch", "just want your feedback", "I know you're busy" to the banned list if not present.
- His "no research-showing personalisation" supports our decision to state no fact about the lead's business.
- Conflict, mild: he says the goal is a meeting. Our Touch 1 asks a priority question, not for a meeting (known, deliberate in the repo; a priority reply can lead to a call). Keep, but note his view.
- Conflict, mild: his subject line is the sender's credential. Ours is `Company / topic`. We have no credential worth using (no med-spa work, no named clients), so keep ours; do not test a credential subject without a true credential.
- Idea to test later, only if true: a confirmed credential or backer as the cause. We have none confirmed. Do not invent one.
- Our word range (45 to 70) is a house rule; he says length follows the theory, not the other way round.

### 2. Outbound Architecture + Efficiency
- URL: https://thephysicsofstartups.substack.com/p/outbound-architecture-efficiency
- Date: 2023-06-30

A short planning post, not a writing guide. He splits outbound along two lines: channel (call, email, LinkedIn; more than one channel usually needs an SDR) and personalisation (none, "relevant" to a sub-group, or fully one to one). He says more personalisation generally works better and multi-channel beats single channel, but is costly to run. His starting stack: high-volume ICP-fit email as a cheap base; automated LinkedIn sequences that are relevant but not one to one; and one to one multi-channel for a company with a salesperson, fed by leads from the first two (for example companies that open the email often). He says nothing on subject lines, length, follow-up timing, volume, deliverability or reply rates, and he defers warm-up and email automation to later posts. No results are shown for "2x to 5x".

For KodoAI:
- Our design is "ICP fit, single channel, no personalisation". That is his lowest rung. His later posts say relevance (a trigger or situation) does better, so personalisation is a later test, not a Touch 1 rule.
- His idea to hand "opened the email often" leads to a person is not usable now: we do not track opens (they hurt deliverability and are unreliable). Skip.
- Nothing here conflicts with the Touch 1 spec.

### 3. The "No Speculation" Rule
- URL: https://thephysicsofstartups.substack.com/p/the-no-speculation-rule
- Date: 2026-08-07

Not about email writing. His rule: do not guess about the future, about what might be true now, or about abstractions (personas, markets). Learn from what real individual customers say and do. Treat what customers say about the future (for example "this will be a priority in Q4") as worth close to zero. A claim like "this would save us $10M" should lead to a question, not an assumed sale. Test a demand hypothesis with about five one to one sales calls with people who match it, not surveys or discovery interviews. In Phenomenology he points to this rule as the way to find the "hierarchy of interestingness": watch what outreach your targets already receive and talk to people who have sold to them.

For KodoAI:
- Supports the existing rule: no claim about the lead's business, no invented numbers or ROI.
- Do not read a "yes, we're working on it" reply as demand. Count a reply as positive only when it agrees to a call or asks about the offer (already our reading rule).
- Read every reply by hand; his method is learning from individuals, not from a rate.
- Check, if a med spa replies with a stated future plan, discount it.
- No conflict with Touch 1.

### 4. Be weird: a guide to founder-led outbound (and life)
- URL: https://thephysicsofstartups.substack.com/p/be-weird
- Date: 2025-04-11

His claim: founders make their outreach bland and it gets near-zero replies; the cure is a message so specific to who you are that it would be odd not to answer. He names failing styles: the clever "sales haiku", the formal "HubSpot standard" value-prop pitch, the "bank shot" (asking who handles X), breakup emails, and shallow personalisation. Examples he gives that he says work: a notable investor's name as a hook, and a founder-credibility opener (a repeat CEO building a tool they needed, seeking advisors, asking for a call). The goal is to get conversations first, then find intense demand. He says his own fully automated outbound gets a reply rate above 50 percent (500+ sent) with over 90 percent of replies positive; the method is not shown on the page, and the result is self-reported.

For KodoAI:
- Conflict with the current Touch 3: he lists breakup emails among styles that fail. Our Touch 3 is a plain goodbye with one question. It is the owner's choice and is short and honest; keep it, but treat it as untested and watch its reply count against Touch 2.
- Conflict with the confirmed-facts limit: his working hooks are credentials, investors, "2x CEO". We may not claim anything outside the confirmed list. The only true "weird" asset we have is the founder story. So the story opener is the nearest allowed version of this advice. Make it more specific and personal only with true details (for example which treatment, how long the wait was), after the owner confirms them in writing.
- The repo's Writing Rules already say "Earn interest honestly". Do not copy his investor name-drop or "advisory board" invite: we have no investor or board, and it would be a false claim.
- His 50 percent reply rate is not a benchmark for us (different buyer, unknown method).

### 5. Pipeline mega-post
- URL: https://thephysicsofstartups.substack.com/p/pipeline-mega-post
- Date: 2025-09-20

A pipeline overview, not an email guide. Early stage ("founder magic"): send a message only you could credibly send (a notable credential, a keynote, a known investor, an odd expertise), change it every one to two weeks with feedback from a real prospect, and aim for 5 to 10 meetings a week by spending 2 to 3 hours each morning on outreach. He gives three short "good" pitches and one "bad" one (generic, reads like a sales email, something you would never say aloud). Extra ideas: advisors making warm intros for equity; "Goblin Mode" stunts when outreach stalls. Later stage ("toll booth"): put your offer where the cause of demand already is, then scale with outbound, events, PR or SDRs. It has no guidance on length, subject lines, follow-ups, volume or deliverability.

For KodoAI:
- Iterate weekly on the opener, with prospect feedback. We run two openers per batch of 100; his pace (change every one to two weeks) is faster than ours. Fine, since sending volume is small.
- Test for any line: would you say it out loud to the owner at a conference? The two openers pass; "We've worked with ..." would not.
- His "toll booth" idea fits a later move (contact a med spa at the moment of an inquiry problem, for example a new ad or a hire). Not for Touch 1 now.
- Do not copy the equity-for-intros advice.
- No conflict with Touch 1.

---

## Part 2. Other articles about writing cold messages, found in the archive

### 6. Demand-side cold outreach
- URL: https://thephysicsofstartups.substack.com/p/demand-side-cold-outreach
- Date: 2021-06-26 (early How to Grow newsletter; older and less polished)

Most cold outreach is written from the seller's side. Write from what the buyer is trying to do, using "persona plus situation", and use signals (timing, hires, funding, ads, regulation) to guess likely needs. Message shape: a subject that points at the signal or the goal; a body of signal, then likely goal, then maybe what you do, then an offer to help; keep it short; drop HubSpot-style templates. Two sample sequences (OKR software, QA software) tie each email to a timed signal.

For KodoAI:
- Supports a later test: a dated, sourced signal (our `signals` pass already stores one) as a possible Touch 1 line. The current spec keeps signals out of the email on purpose, because a stated fact can be wrong or stale (two negative replies already rejected a stated fact). Treat this as a future test, one variable at a time.
- Sample sequences are untested; no results.

### 7. A different, less cringe-worthy way to do outbound (title shortened in slug: a-different-less-cringe-worthy-way)
- URL: https://thephysicsofstartups.substack.com/p/a-different-less-cringe-worthy-way
- Date: 2021-04-17

Generic outbound (a title and size list, templated email, heavy follow-up) gets about 1 to 2 percent meetings. Buyers buy after an event in their world (a "trigger"), not because of demographics, so find signals that a trigger has happened and write around it. Example: a message about a first quality-engineer hire offering pitfalls, instead of "are you having quality issues?". He hopes for 10 percent or more; that is a question, not a result. He also says seven follow-up emails in three weeks is irritating.

For KodoAI:
- Supports the short cadence (Day 0/3/7, no Touch 4). Do not add more follow-ups.
- Do not open with "are you having problems with X?" style questions that assume a pain. Our question asks about priority, which is gentler.
- The 1 to 2 percent figure is a rough base to expect for generic email; plan on low numbers for 100 sends.

### 8. How to figure out Outbound Messaging (part 4 of his outbound guide)
- URL: https://thephysicsofstartups.substack.com/p/how-to-figure-out-outbound-messaging
- Date: 2023-08-19

Cold email is hard for founders and "best practices" can still get nothing. He shows one email that broke most rules (about a page long, dense, many links, formal) and got about a 10 percent booking rate. His point: no universal rules; the answer depends on product and buyer, and you need rejections to learn why. Three ways to find messaging: cold calls (fastest, painful; he changed wording after one prospect said most employees rent); fully manual custom outreach, keeping what replicates; or high volume (thousands of generic emails, then refine from replies), which needs sending infrastructure.

For KodoAI:
- Supports reading every reply and every rejection as data, and not treating a template rule (including our own word limits) as law.
- Warns against over-trusting short-email dogma. Our 45 to 70 word range is a house rule, so a future test of a longer, reason-rich email would not break his view (but would break our spec; owner decision).
- One data point, no baseline.

### 9. Outbound messaging, part 2
- URL: https://thephysicsofstartups.substack.com/p/outbound-messaging-part-2
- Date: 2023-08-25

Most messaging goes product, then feature, then pain point. Buyers only pay attention to their top one or two problems, so start from their top problems or goals and connect the product after. He says this customer-first order helped his own company reach $5M ARR. No templates or rates.

For KodoAI:
- Our Touch 1 question starts from the owner's objective ("getting inquiries to a booking"), which matches. Keep the question about their goal, with the product line short.
- Evidence is one anecdote.

### 10. Practical, automated outbound (via LinkedIn)
- URL: https://thephysicsofstartups.substack.com/p/practical-automated-outbound-via
- Date: 2023-05-13

LinkedIn-only. Broad lists with long sequences get under 1 percent; targeted outreach gets 10 to 20 percent or more (the 20 percent is second-hand). Send connection requests with no note; open with value or a link in common, not a pitch ("start conversations, don't pitch"); run small weekly experiments (2 to 3 angles, at most 100 people each, 30 to 60 minutes of setup); scale what gets 10 percent plus and leads to meetings. Targeting ideas: hiring for a role, new hires, recent funding or launch.

For KodoAI:
- Experiment size ("at most 100 per test") matches our batch of 100. Good support for judging small tests loosely.
- Cross-channel, so no email rules. LinkedIn is not in scope for us.

### 11. Outbound Playbook: Job Changes
- URL: https://thephysicsofstartups.substack.com/p/outbound-playbook-job-changes
- Date: 2023-07-14

Tool recipe: target companies with a fresh job post (they likely have budget and a goal) or people in a new role in the last 90 days (they want to prove something), using Apollo plays and Sales Navigator. No copy, no results.

For KodoAI:
- A med spa hiring a front desk, patient coordinator or marketing role is a possible dated signal for a later test. Needs a sourced URL and date (existing rule). Not for Touch 1.

### 12. B2B Sales: The SDR Motion, Part 1
- URL: https://thephysicsofstartups.substack.com/p/b2b-sales-the-sdr-motion-part-1
- Date: 2023-07-28

Outbound goes "magic", then "math", then "babysitting"; stages cannot be skipped. Early on, the founder must do it, because a founder can send messages (founder magic) that an SDR cannot. Only after targeting and messaging work does it become a formula. No email copy or numbers except 200+ calls a day with a parallel dialer.

For KodoAI:
- We are at "magic". Do not scale volume until a message gets replies. This fits the ramp and the 3 percent bounce guard.

### 13. Scaling Sales: The SDR Motion
- URL: https://thephysicsofstartups.substack.com/p/scaling-sales-the-sdr-motion
- Date: 2023-08-04

Argues SDRs still matter. They reach each in-market account several ways (multi-channel, multiple contacts) and refine playbooks. Planning numbers: about 5 accounts or 25 leads per SDR per day, about 200 live leads in a two-week sequence. He wants to move the chance of reaching an in-market account from about 1 percent to 10 percent or more (a goal). No email deliverability, warm-up or volume limits are covered.

For KodoAI:
- Useful only for the idea that one email to one person is a weak reach. A second contact at the same med spa is a possible later test; our rules currently contact one owner.
- Nothing on deliverability in any Snyder post I read; do not cite him for it.

### 14. It's the messaging, stupid
- URL: https://thephysicsofstartups.substack.com/p/its-the-messaging-stupid
- Date: 2023-12-15

Weak messaging is the main reason tech teams cannot sell. Three failures: stating the obvious, saying what anyone could say, and using your own words, not the buyer's (a "People Operations Platform" confused buyers; "Employee Retention Software" worked). Applies to outbound, the website and the sales call. No outbound tactics or data.

For KodoAI:
- Use the owner's words: "inquiries", "bookings", not "AI systems", "handoff". Our opener B line "I build around the handoff" is the owner's vocabulary, not theirs; a possible wording test. "Custom AI systems" is also generic ("what anyone could say"). Flag for the owner, not a change.

### 15. The Calendar Standard
- URL: https://thephysicsofstartups.substack.com/p/the-calendar-standard
- Date: 2026-07-24

Founders pre-sales-team should spend the best hours of the day booking calls. If you cannot get meetings, you probably send too little, or your message discourages meetings. Good outbound makes the prospect the focus and asks what they find interesting; do not pitch or probe for pain in the first message; the goal is the meeting. Send many messages steadily, not in one hour-long burst; cold call with a parallel dialer if email fails (100 dials per meeting). The revenue projection is hypothetical.

For KodoAI:
- Supports steady daily sending (our Mon to Fri window and ramp) over bursts.
- "Do not probe for pain in message one" matches us.
- Conflict, mild: he wants a meeting ask; we ask a priority question first.

### 16. The B2B Standard (v1)
- URL: https://thephysicsofstartups.substack.com/p/the-b2b-standard-v1
- Date: 2026-07-10 (v1, asks for feedback)

Not about writing. It sets targets for early B2B teams: first meetings per week by deal size (3 for $100k plus, 10 for $25k to $99k, 15 under $25k), 60 percent of first meetings showing "pull", 50 percent close. No outreach tactics.

For KodoAI:
- Only use is as a sanity range for meetings per week; they are his targets, not measured results. Not for email rules.

### 17. Goblin mode and Aero mode
- URLs: https://thephysicsofstartups.substack.com/p/goblin-mode (2024-11-01); https://thephysicsofstartups.substack.com/p/aero-mode (2026-05-29)
- Dates as shown.

No cold email content. Goblin mode: when stuck, push hard on the one bottleneck for a day (example: contact as many potential customers as possible in 24 hours). Aero mode: pick one customer group that obviously should buy and one pipeline method that works; cold calling a reasonable list is the fallback. All anecdotal.

For KodoAI:
- Not rules for Touch 1. Skimmed in full; nothing to apply beyond focus (we already test one vector, conversion_recovery).

### 18. Different: long sales copy, trigger thinking, and email strategy
- URL: https://thephysicsofstartups.substack.com/p/different-long-sales-copy-trigger
- Date: 2020-10-03 (very early newsletter)

Says long copy can beat the usual "one-line cold email" advice, citing old direct-mail letters; write for the real buyer who wants information. Also: target the trigger moment, not demographics. No data.

For KodoAI:
- Weak evidence; the direct-mail example is not cold email to owners. Do not use it to lengthen Touch 1.

---

## (a) Ranked: the five most useful rules for our Touch 1, 2 and 3

1. Give the reader a reason to reply that is true and interesting to them; every other choice follows. Our cause is currently the founder story only, so test it hard and replace it only with a confirmed true fact. Source: The Phenomenology of Cold Outbound (with Be weird).
2. Do not use defensive or "salesy-non-salesy" wording ("not selling anything", "no pitch", "I know you're busy", "just want your feedback"), and do not add research-showing personalisation. Add these phrases to the banned list. Source: The Phenomenology of Cold Outbound.
3. Ask about the buyer's goal in their own words, not our product's words; avoid "are you having problem X?" openers. Consider testing "inquiries" and "bookings" wording over "handoff" and "custom AI systems". Sources: Outbound messaging part 2; It's the messaging, stupid; A different, less cringe-worthy way.
4. Keep follow-up short and few: one bump around day 3, no long chasing (he calls seven emails in three weeks irritating). Our Day 0/3/7 with no Touch 4 fits. Treat the goodbye as untested because he lists breakup emails as a failing style. Sources: Phenomenology (bump after 3 days); A different, less cringe-worthy way; Be weird.
5. Judge results from reading real replies, in small tests; discount any stated future plan; count only agreed calls or offer questions as positive. Sources: The "No Speculation" Rule; How to figure out Outbound Messaging; Practical, automated outbound (tests of at most 100).

Also close: do not copy his credential, investor or advisory-board hooks unless the owner confirms the same fact is true for him (Be weird; Phenomenology).

## (b) Articles found beyond the already-cited list

| Title | URL | Date | Why useful |
|---|---|---|---|
| Demand-side cold outreach | https://thephysicsofstartups.substack.com/p/demand-side-cold-outreach | 2021-06-26 | Signal then goal message shape; basis for a later signal-line test |
| A different, less cringe-worthy way (outbound) | https://thephysicsofstartups.substack.com/p/a-different-less-cringe-worthy-way | 2021-04-17 | Triggers over lists; 1 to 2 percent generic base rate; over-following-up annoys |
| How to figure out Outbound Messaging | https://thephysicsofstartups.substack.com/p/how-to-figure-out-outbound-messaging | 2023-08-19 | No universal rules; learn from rejections; high-volume route |
| Outbound messaging, part 2 | https://thephysicsofstartups.substack.com/p/outbound-messaging-part-2 | 2023-08-25 | Start from buyer's top problem, not the product |
| It's the messaging, stupid | https://thephysicsofstartups.substack.com/p/its-the-messaging-stupid | 2023-12-15 | Use buyer words, avoid claims anyone could make |
| Practical, automated outbound (via LinkedIn) | https://thephysicsofstartups.substack.com/p/practical-automated-outbound-via | 2023-05-13 | Small tests of at most 100; 10 percent bar to scale (LinkedIn) |
| Outbound Playbook: Job Changes | https://thephysicsofstartups.substack.com/p/outbound-playbook-job-changes | 2023-07-14 | Hiring signal as a later targeting test |
| B2B Sales: The SDR Motion, Part 1 | https://thephysicsofstartups.substack.com/p/b2b-sales-the-sdr-motion-part-1 | 2023-07-28 | Magic then math; do not scale before messaging works |
| Scaling Sales: The SDR Motion | https://thephysicsofstartups.substack.com/p/scaling-sales-the-sdr-motion | 2023-08-04 | Reach per account; second contact idea |
| The Calendar Standard | https://thephysicsofstartups.substack.com/p/the-calendar-standard | 2026-07-24 | Steady daily sending; no pain probing in message one |
| The B2B Standard (v1) | https://thephysicsofstartups.substack.com/p/the-b2b-standard-v1 | 2026-07-10 | Meeting targets (his own, unproven); no email content |
| Goblin mode / Aero mode | https://thephysicsofstartups.substack.com/p/goblin-mode, https://thephysicsofstartups.substack.com/p/aero-mode | 2024-11-01, 2026-05-29 | Low value for email; focus only |
| Different: long sales copy, trigger thinking... | https://thephysicsofstartups.substack.com/p/different-long-sales-copy-trigger | 2020-10-03 | Low value; long copy claim is weak evidence |

Not read (titles suggest the other two categories or little email content): the PULL series, how-to-start-a-sales-call, founder-led-sales, my-sales-call-script, the-physics-of-sales-part-2, the-toll-booth, how-to-describe-your-product-quickly, why-your-value-prop-sucks, nobody-wants-ai and other 2023 to 2026 posts. A few, such as why-your-value-prop-sucks and how-to-describe-your-product-quickly, could help with wording of the offer line and are worth a later read. The archive page lists 292 posts (sitemap). The site was not crawled in full.

Also: the "Pipeline mega-post" has a companion podcast episode on cold outbound; not read.

## (c) What he says is unknown or untested (do not treat as proven)

- The cause and hierarchy theory is "my attempt"; his words call it a work in progress. His benchmarks have no sample sizes or time frames.
- All reply and meeting rates are his own: email 3 to 5 percent meetings (varies wildly), 10 percent for one unusual email, Waffle above 50 percent reply (self-reported, method not shown), LinkedIn 20 percent plus (second-hand), cold calls 1 in 50 to 100. None is a med-spa or KodoAI benchmark.
- "Polished AI-written copy gets 0 percent" and "removing the first name can beat personalisation" are claims with no data.
- The investor name-drop, advisory-board invite and HVAC association hook are anecdotes.
- Breakup emails, short vs long copy, and personalisation depth: he gives conflicting or untested views across years (2020 long copy; 2025 breakup emails fail; 2023 "more personalisation works better"). Treat as open.
- Triggers and signals as better targeting: stated as expectation; the 10 percent meeting rate is a question, not a result.
- No Snyder post I read covers deliverability, domain or inbox warm-up, sending caps or spam rules. Do not cite him for those.
- The "90 percent plus of replies positive" and "$2M a year" figures are hypotheticals or self-reports.
- His rules target meetings with B2B software buyers. Med spa owners and a fixed priority question are outside what he tested.
