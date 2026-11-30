# KodoAI Med Spa Outreach: End-to-End Operating Guide

**For:** the ChatGPT project that runs Soban's med-spa cold email.
**Version:** Final as of October 10, 2026.
**Read this first.** It is the map. The other three files contain the detailed rules.

**Project language:** Use US English in every research note, email and Notion entry.

---

## 1. Authority and canonical files

Authority order:

1. Soban's current-chat instructions.
2. The live Notion page **Med Spa Cold Email Tracker**.
3. This operating guide.
4. `Med-Spa-Touch-1-Research-Master-Prompt.md` for Touch 1.
5. `Med-Spa-Follow-Up-Master-Prompt.md` for Touches 2 and 3.
6. `medspa-three-touch-playbook.md` for the remaining Touch 2 model and its evidence limits.
7. Live prospect research.

If two sources conflict, follow the higher source and flag the conflict.

Retired material must not be used: `Med-Spa-Touch-1-Research-Master-Prompt-Lean.md`, `N.O.W-framework.txt`, `The-KodoAI-Med-Spa-Outreach-Protocol.txt`, competitor-first openings, competitor-gap assets, accumulated-loss claims, mandatory competitor research, and modeled Touch 1 treatments, slots, memberships or hours.

---

## 2. The governing theory

**A public workflow gap is not demand.** A signal-led prospect qualifies when research finds a current situation that plausibly creates a project now. A relevance-led prospect does not claim demand; it qualifies only when a real observed handoff gives KodoAI a business-specific reason to test priority directly. A static form, phone number or awkward booking page is insufficient by itself unless it meets that relevance-led gate.

Every send must answer five questions:

1. **Current signal:** What changed recently?
2. **Likely objective:** What are they probably trying to accomplish?
3. **Relevant handoff:** What observable workflow could obstruct that objective?
4. **Reason to respond:** Why would this founder care about hearing from KodoAI now?
5. **Evidence strength:** Which parts are observed facts, reasonable inferences or unknown?

For signal-led Touch 1, the current signal and relevant handoff must both be observed and sourced. For relevance-led Touch 1, Current Signal is recorded as Unknown while the relevant handoff must still be observed and sourced. The likely objective is normally a reasonable inference and must be tested by the closing question. Unknowns never appear in the email.

**No observed current signal, no signal-led Touch 1.** Do not rescue a weak lead with a competitor comparison or a modeled number.

No current signal means no signal-led Touch 1, not automatically no outreach: see the relevance-led fallback in `Med-Spa-Touch-1-Research-Master-Prompt.md` section 8a for a lead with a real observed handoff but no dated signal (full gate detail lives in Med-Spa-Touch-1-Research-Master-Prompt.md section 4.5). Missing online signals do not establish that nothing is happening internally. The relevance-led fallback is a standing route, not an exception to remove.


### Market strategy before KodoAI has its own client examples

Soban is testing an offering in a category where other providers' work may show a viable opportunity. An existing KodoAI client or case study is not required to research or approach a qualifying prospect. Truth rule (November 30, 2026): no email makes a claim about past work, clients, customers or results unless the owner confirmed it in writing in `KodoAI-Cold-Outreach-Writing-Rules.md`, which keeps the list of confirmed facts. There is no named-client credibility line, and KodoAI has no med-spa client.

Use sourced category evidence to choose which workflows and capabilities to test. This market-level evidence does not establish one clinic's internal priority, need to switch or intent to buy. The email tests that priority. Keep public observations, inferred objectives and buyer-confirmed facts separate.

Rob's [Waves, dams, and rivers](https://thephysicsofstartups.substack.com/p/waves-dams-and-rivers) is supporting strategy context. Refer to `KodoAI-Cold-Outreach-Writing-Rules.md` for the attribution and evidence limits. Category research is separate from the optional prospect-specific competitor analysis below.

---

## 3. Active Touch 1 vectors

There are three active Touch 1 vectors.

| Vector | Signal-led current situation | Relevant handoff |
|---|---|---|
| Conversion recovery | New advertising, treatment launch, lead source, booking route, provider or location creating new inbound demand | An observed inquiry-to-booking handoff tied to that change |
| Capacity | Live hiring (for example a patient coordinator or front-desk vacancy), overtime, outsourced cover, a new site, stated expansion, an expanded coverage need or a current evening/weekend demand signal | The repetitive booking, follow-up, call-handling or channel-reconciliation work attached to that situation. A call route that demonstrably stops or degrades outside a verified window, with no equivalent 24/7 route, also qualifies |
| Rebooking and retention | New treatment program, membership, provider or service line with an obvious return cadence | A visible manual or fragmented recall route tied to that program |

Retired as standalone Touch 1 vectors:

- **After-hours call coverage.** It overlaps native voice receptionists on the major platforms and is now an observed handoff under Capacity. The after-hours evidence rules still apply to any email that mentions calls: posted office hours are not proof that calls go unanswered, verify what happens outside the window, rule out a 24/7 human, answering service, voice agent or equivalent self-service route, and never claim one is absent without public evidence.
- **Cancellation recovery.** It overlaps native waitlist features and, per the October 10 vector review, has a small recoverable pool. A cancellation or waitlist gap may appear as the handoff under Capacity or Rebooking and retention only when native-platform screening shows the refill mechanism absent, disabled or failing.
- **Capacity without hiring** and **Membership growth** were already retired. A membership launch may supply a current signal for conversion or for rebooking and retention when the public handoff supports it.

Rebooking and retention is expected to run relevance-led more often than the other two, because dated signals for it are rare. The lane is still derived only from Current Signal's Evidence Strength.

For relevance-led Touch 1, a current situation is not required. Select one of the three active vectors from the observed handoff, apply the same native-platform and contradiction screening, and hold when the handoff itself cannot reach Observed fact.

---

## 4. Notion objects

| Object | Use |
|---|---|
| [Med Spa Cold Email Tracker](https://app.notion.com/p/462cc5546c5082b3bab2818d126b4029) | Live operating page, templates, screening rules and quality gate |
| **Med Spa Prospects - Batch03** | Live pipeline, created October 10, 2026; all new prospect profiles and their Touch 1 sends go here |
| **Med Spa Prospects - Batch02** | Previous live pipeline; no new profiles. Read for duplicate and reply history. Touch 2, Touch 3 and confirmed resends for prospects already in it are still logged in their existing rows |
| **Med Spa Prospects** | Batch 01 archive; read for duplicate and reply history, never write |
| **Competitor Library** | Optional market intelligence only when competitor activity is the current signal |
| **Competitor Library - Batch02** | Holds a few early September 2026 rows. Not used for new work. Check its rows before deleting |

Current Touch 1 fields are: **Current Signal**, **Likely Objective**, **Relevant Handoff**, **Reason to Respond**, **Evidence Strength**, **Vector Used**, **Subject**, and **Email Body**. Legacy fields such as **Touch 1 Number** and competitor properties may remain on historical records but are not required for new Touch 1 sends.

The Touch 1 lane is derived from **Current Signal's Evidence Strength**. Do not create a separate signal-led or relevance-led Notion field.

The Batch02 **Vector Used** dropdown still lists After-hours call coverage, Cancellation recovery, Capacity without hiring and Membership growth only because historical rows use them; do not remove the legacy options there. Batch03 lists only Conversion recovery, Capacity and Rebooking and retention, so select one of those for every new row. Batch03 also has no **Gap Verified** or **Touch 1 Number** property.

---

## 5. End-to-end Touch 1 run

### Stage 1: duplicate and DNC check

Search Batch03, Batch02 and the Batch 01 archive before researching. Stop immediately if **Do Not Contact** is checked. Do not repeat a completed sequence unless Soban explicitly starts a new one.

### Stage 2: qualify the account and buyer

The business must be a trading US or Canadian med spa, day spa, wellness spa, cosmetic dermatology practice or aesthetics group where the relevant service line is material. The buyer must control communications, booking, data or integrations: founder, co-founder, owner, CEO, president, COO, executive director or an owner medical director.

**One Touch 1 per company.** If a lead list surfaces several contacts at the same company, research them all, pick the single best-qualifying executive-level contact and draft to that person only. If no contact at the company reaches the executive-level bar (for example only a CFO or a VP of Finance, HR or Marketing surfaces), skip the company. Do not run it.

Standing disqualifications: **Fibroblast Treatment Utah, Esthetics by Emi Med Spa, CoCo Art & Spa, Enliven Medical, and Modern Med Spa**. Apollo, Vibe Prospecting, Phantom Buster and manual research found no qualifying buyer contact. Do not draft to a non-qualifying contact at any of them.

### Stage 3: verify the current signal

Record the source, date and whether the signal is still live. Good signals include a live job post, dated expansion, new location, new provider, new service or device, new campaign, new operating hours, acquisition, platform migration or a competitor move that changes the local market.

A permanent website feature, ordinary opening hours, a generic service menu or an old announcement is not enough.

If no signal reaches Observed fact, record Current Signal as Unknown and evaluate the relevance-led gate. Do not hold solely because the signal is missing.

### Stage 4: form the prospect relevance case

Write the likely objective in plain language. Then identify one public handoff directly connected to it. For signal-led Touch 1, the signal, objective and handoff must form one coherent chain. If they do not, evaluate whether the observed handoff independently meets the relevance-led gate; otherwise hold the lead.

### Stage 5: screen the vector

Inspect the public website, booking platform, social booking routes, phone route, text, WhatsApp, Linktree, Google messaging, forms, landing pages and current hiring or expansion signals. Never submit, call, book or mystery-shop.

Screen native capabilities before selecting a vector. A platform selling a feature does not prove the clinic enabled it, but a visibly working native route blocks the overlapping angle.

Zenoti AI Plus or AI Workforce being live does not disqualify a prospect by itself. Walk only when the current evidence shows the exact bottleneck in question is already covered end to end: clinical triage or screening, Instagram DM handling, multi-constraint device/room/provider scheduling, or cross-platform continuity. Otherwise position KodoAI as a custom layer sitting on top of Zenoti, never as a replacement. Apply the same logic to PatientNow after checking PatientNow's own current AI and automation capabilities for the exact workflow.

### Stage 6: competitor conditional

Competitor research is never mandatory. Use it only when the competitor's recent action is itself part of the current situation: for example, a directly overlapping clinic launches a new location, service, campaign, booking route or 24/7 coverage that creates present market pressure.

Do not use static parity, treatment-menu overlap or "they book better" as the reason to send. A competitor name appears in the email only when naming it materially clarifies the current situation without shaming the prospect. Otherwise keep it internal or omit it.

### Stage 7: draft and present

Use one of the two fixed openers in section 6, unchanged: 45 to 70 words excluding subject, 5 to 8 sentences in the body, US English, no em dash and one question at the end. Show it in an editable email writing block. State that nothing has been sent and Notion is unchanged.

### Stage 8: send and log

Nothing is sent without Soban's explicit approval. After he confirms the send, record the exact subject and edited body in Batch03, set **Campaign Batch** to exactly `Batch03` (no other wording), set **Status = Sent**, **Touch = 1**, and record the actual send date. Then set **Next Follow-ups = send date + 3 days** yourself. Batch03 has no Notion automations, so it never updates on its own.

---

## 6. Touch 1 text (two fixed openers)

Touch 1 is one of two fixed openers, “story” or “builder”, split near 50/50 inside each batch. Do not rewrite, reflow or add to them. The exact texts, the objective phrase and subject topic per vector (only conversion recovery has text so far), and the Touch 2 and Touch 3 texts are in `KodoAI-Cold-Outreach-Writing-Rules.md`, section “Touch 1 openers (2026-11-30)”. The five rules for length and voice are in the same file, section “Touch 1: the five rules”.

**Subject:** `[Company] / [subject topic]`. For conversion recovery the topic is `inquiry follow-up`.

Neither opener states the current signal or the relevant handoff. Both stay in the research record as private call prep. The relevance-led fallback (Touch 1 prompt, section 8a) changes only what is recorded in the research fields, not the email text.

### Truth rule

No claim about past work, clients, customers or results unless the owner confirmed it in writing in `KodoAI-Cold-Outreach-Writing-Rules.md` (list: “Confirmed facts”). Touch 1 does not mention Bluegile.

Never state or imply:

- a named client or company, or “we've worked with,” “we work with,” “worked with,” “our clients,” “clients like,” “customers like,” “trusted by” or “clients include”;
- a med-spa, aesthetics or healthcare client or experience;
- that any company uses, endorses or referred KodoAI;
- any result, saving, rating, client count, number or promise;
- the name of the firm that uses the intake system, or the words “law firm”;
- SOC2 or other compliance wording, or any pricing.

If a prospect asks about past work or clients, do not answer from memory. Hand the question to Soban.

---

## 7. Research example: SEV Skin (signal-led, Capacity)

Illustrative research only; SEV already received a Touch 1 on October 4, 2026. The current signal was 14 live Front Desk Sales Associate postings across 13 cities (read October 4, 2026). The relevant handoff was the posting's own duties: booking, changing and cancelling appointments and answering calls, emails and voicemail. The likely objective, a reasonable inference tested by the question, was adding studios without front-desk workload growing in step. Re-read posting dates and role counts before any real send.

The email text of that send is not reproduced here: it contained the retired named-client line. The record of what was sent stays in Notion. A Touch 1 sent today would be one of the two fixed openers, with this signal and handoff kept as private call prep.

---

## 8. Failure modes

1. Sending from a static website detail that does not meet the relevance-led minimum gate.
2. Treating a signal as proof of the buyer's internal problem or priority.
3. Writing a competitor comparison merely to demonstrate research.
4. Using modeled treatments, slots, memberships, hours or dollars in Touch 1.
5. Letting the handoff drift away from the current signal in a signal-led email.
6. Putting a reasonable inference into the email as an observed fact.
7. Using posted office hours as proof that calls go unanswered.
8. Using a cancellation or waitlist gap as the handoff without showing the native waitlist is absent, disabled or failing. Cancellation recovery is no longer a standalone vector.
9. Filling a bracket with an unsupported assumption to finish the draft.
10. Drafting to more than one contact at the same company, or to a non-executive contact when no executive-level contact qualifies.
11. Selecting a retired vector (After-hours call coverage, Cancellation recovery, Capacity without hiring or Membership growth) for a new row.
12. Stating the prospect's signal or handoff in Touch 1. Both stay private call prep.
13. Going past 70 words or eight sentences, rewriting a fixed opener, or adding rapport detail.
14. Naming Bluegile in Touch 1, or any claim about past work outside the confirmed facts: a named client, “we've worked with,” a result, a med-spa client, or a named company implied to be a KodoAI customer.
15. AE phrasing such as “I wanted to reach out,” “touch base,” “solutions” or “leverage,” or a meeting or demo ask.

---

## 9. Hard rules

- US English; no em dashes.
- Exactly one question per email, at the end, including Touch 3.
- Touch 1 is one of the two fixed openers: 45 to 70 words, 5 to 8 sentences, founder voice.
- Truth rule: no claim about past work, clients or results outside the confirmed facts in `KodoAI-Cold-Outreach-Writing-Rules.md`, and Touch 1 does not mention Bluegile. Never imply a med-spa client base, a named company using KodoAI or results.
- No Touch 1 modeled performance or financial figures.
- No meeting, call, trial or asset offer in Touch 1.
- No generic compliments, fake familiarity or jargon. A slightly conversational tone is preferred.
- No clinical judgment, diagnosis, candidacy assessment or unverified compliance claim.
- Never claim a voice agent or answering service is absent without public evidence.
- Never submit a form, call, book or mystery-shop.
- Process one prospect at a time unless Soban requests a batch.
- Preserve historical outreach; confirmed resends are appended as new history, not treated as if the earlier send never happened.

---

## 10. Follow-up boundary

Touch 1 tests the objective with a fixed opener and states no signal or handoff (they stay in the research record). It no longer supplies a number for Touch 2 to repeat. The follow-up prompt must pull the signal, objective, handoff, evidence strength, vector and exact Touch 1 body.

The annual planning model is removed. Touches 2 and 3 carry no planning model, modeled figure or number of any kind. Touch 2 is a plain same-thread bump. Touch 3 is a plain goodbye with one question about the same objective, as set out in `Med-Spa-Follow-Up-Master-Prompt.md`. The five-rule sentence range belongs to Touch 1 only; Touches 2 and 3 stay short bumps in the same founder voice.

Touch 3 replaces the former close-off with a plain goodbye. It uses 15 to 40 words excluding greeting and signature, exactly one question at the end, and no new prospect claim, research, proof point, diagnosis or offer. It claims no selectivity or readiness criterion. Do not imply existing med-spa clients, limited slots, a full calendar, deadlines or a quarterly capacity limit.

The exact Touch 2 and Touch 3 templates, Day 0/3/7 cadence and word limits are KodoAI decisions. Rob's supplied article supports an email bump after three days; it does not prescribe this complete sequence.

Rows tagged with a retired vector complete their cadence unchanged. Touch 2 and Touch 3 carry the objective already tested in Touch 1, so the vector label does not change the follow-up.
