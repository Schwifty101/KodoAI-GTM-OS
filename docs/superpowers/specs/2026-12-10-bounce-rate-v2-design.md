# Bounce rate v2: two verifiers, source gating, measured by shadow mode (2026-12-10)

Owner decision 2026-12-10: target a bounce rate of 3% or under. Volume goal: 840 emails a month (280 fresh leads, 3 touches each), later about 1,000 fresh leads a month with more mailboxes. Cost is not the limit at this volume; the reliability of each check is.

## Why (facts, checked 2026-12-10)
- 6 bounces in 96 sends in 7 days. Three were before the NeverBounce stack went live (2026-12-09). Since then 2 of 39: `devin@oremdermcenter.com` (NeverBounce said `catchall`, our rule let it pass; Gmail said 5.1.1 address not found) and `tbrennan@kalologie.com` (NeverBounce `valid`; Gmail said 5.7.1, a recipient-side policy block no checker can see).
- Bounces by email source (sent Touch 1, small numbers): site+hunter 0/31, search+hunter 3/54, research+hunter 1/11, prospeo 1/4, pasted by owner (sheet, contactout) 0/8.
- The Send page rate counts every touch. Touch 2 and 3 cannot bounce (they only go to leads that did not), so first-email bounce rate and all-email rate differ by about 3x at steady state. Both must be shown.
- Vendor benchmark (competitor-run, contested catch-all set only): NeverBounce resolves about 4% of hard catch-all addresses, ZeroBounce about 61%. Treat as a hint, not proof.
- Not used today: Snov, Tomba, RocketReach, Lusha, Apollo, ContactOut keys (not read by code). Owner: do not force them in; add only if the bake-off shows a gap.

## Goals / non-goals
- Goal: first-email bounce rate at or under 3% over a rolling 30 first-emails, without losing more than a few leads a week.
- Goal: every decision is backed by real outcomes (labeled set + shadow log), not vendor claims.
- Non-goal: new data vendors, more mailboxes, or any change to copy, windows or ramp.
- Anti-goal: a rule that looks good on 12 bad emails and starves the queue.

## Approaches considered
1. Drop all catch-all. Simple, loses about a third of good leads. Rejected.
2. Catch-all only as a small capped share. Cheap but still sends uncertain mail. Kept as a fallback.
3. **Chosen:** second verifier (ZeroBounce) with an agreement rule, tuned by a bake-off on labeled real outcomes, then shadow mode, then enforce. Source gating added only if the data supports it.

## Plan
1. **Bake-off** (read-only, no sends). Labeled set from the database: bad = bounced emails (OS and ledger; policy blocks 5.7.1 kept apart), good = delivered Touch 1 emails older than 2 days plus ledger `no_reply`. Run NeverBounce on all, ZeroBounce on all bad plus the hard cases first within its 200 free credits. Score: bounces caught, good leads wrongly held, catch-alls resolved. Script: `scripts/bounce_bakeoff.py`; labeled data and raw results live in git-ignored `.secrets/`.
2. **Pick the rule** from the scores; replay it over the labeled set and report bounce rate and leads lost. Decision function is pure code with unit tests.
3. **Shadow mode** (about a week): every lead gets the new verdict logged on the lead; nothing is blocked. Compare to real outcomes.
4. **Enforce** only if shadow matches the replay: new rule at select and at the re-check (parked limit 7 days to 2), catch-alls only on both-valid, first-email bounce rate on the Send page, pause on bounces in the last 30 first-emails, 5.7.1 logged apart and the domain never mailed again, fix the "20 sends" text.

## Left to the builder
Exact agreement rule (decided by step 2), ZeroBounce client shape and cost logging, migration for the shadow verdict columns (needs owner yes), UI wording.

## Risks
12 bad examples is thin: shadow mode adds outcomes. Policy blocks put a 1 to 2% floor under any rate. ZeroBounce free credits (200) cap the bake-off size; per-call cost of valid/invalid is not stated in its docs, unknown results are refunded.
