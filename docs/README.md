Last checked: 2026-12-13

# Docs map

Start here. Read in this order:
1. [STATE.md](STATE.md): where things stand now (live numbers, one page).
2. [PLAN.md](PLAN.md): what we are doing and how we judge it.
3. [PARKED.md](PARKED.md): everything on hold, with the trigger to look again.
4. `../CLAUDE.md`: commands, sending rules, safety rules.
5. [HANDOFF.md](HANDOFF.md): reference (file map, data model, how passes run).

## Docs, one line each
- [STATE.md](STATE.md): current counts, settings, VM, balances. The only place with live numbers.
- [PLAN.md](PLAN.md): the game plan from the owner's 2026-12-13 decisions.
- [PARKED.md](PARKED.md): parked and on-hold items, who decides, review dates.
- [HANDOFF.md](HANDOFF.md): reference only, no status.
- [SHEET-GUIDELINES.md](SHEET-GUIDELINES.md): the standard for the Google Sheet.
- [strategy/email-strategy.md](strategy/email-strategy.md): Touch 1, 2, 3 design, bounce rate v2, facts measured.
- [strategy/deliverability.md](strategy/deliverability.md): inbox placement record and what is unknown.
- [runbooks/cloud-runner.md](runbooks/cloud-runner.md): the VM, deploy, owner gates.
- [runbooks/ci-cd.md](runbooks/ci-cd.md): GitHub Actions and the Vercel deploy.
- [spikes/README.md](spikes/README.md): index of the 18 measurement files, with status.
- [superpowers/INDEX.md](superpowers/INDEX.md): every spec and plan with status.
- [research/snyder/README.md](research/snyder/README.md): Rob Snyder reading notes (three category files).
- [law-firms/outreach-log.md](law-firms/outreach-log.md): by-hand law-firm LinkedIn messages sent. Separate from med spa; nothing reads it.

## Folders
- `strategy/`: copy and deliverability.
- `runbooks/`: step-by-step operations.
- `spikes/`: one-off measurements. Keep. Index in the README there.
- `superpowers/specs/`: design specs. `superpowers/plans/`: only the roadmap.
- `history/`: old text kept word for word. Not current. Contains the old HANDOFF, [rulings.md](history/rulings.md), the old website and Notion handoff, the old source pilot plan, and `plans/` (18 finished plans).
- `research/`: reading notes.
- `../MedSpa/`: the owner's outreach rules. The code follows them. Do not edit without the owner.

## Where parked things are
- All in [PARKED.md](PARKED.md). Rejected map sources are also in [spikes/README.md](spikes/README.md).

## How to update
- Every doc starts with the line `Last checked: YYYY-MM-DD`. Change the date only after you re-check the facts.
- Numbers go only in STATE.md. Other docs link to it.
- Every number needs a check (a query, a command, the code or git). If you cannot check it, write "unverified".
- Moved or finished work: move the old text to `history/`, never delete it before its live content has a new home.
- When a plan or spec is built, update its status in [superpowers/INDEX.md](superpowers/INDEX.md).
