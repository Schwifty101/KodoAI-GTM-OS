# Handoff: website and Notion checks (written 2026-12-01)

For the next session. The owner is dyslexic: short plain sentences, bullets, one question at a time. Read `docs/HANDOFF.md` section 0 and `CLAUDE.md` first. This file covers the two things the OS cannot do itself.

## Where things stand
- The Touch 1 rewrite is merged to `main`, pushed (GitHub `Schwifty101/KodoAI-GTM-OS`, `main` at 904bbdd) and deployed to the VM (checked on 2026-12-01). Migrations 0001 to 0020 are applied.
- 66 Batch 03 drafts are written with the new text (story and builder openers) and wait for the owner's approval on `/drafts`. Nothing has been sent. `sending_on` is OFF. `recontact_on` is OFF. The email footer is empty by the owner's choice.
- The Queue tab setting `sheet_queue_size` is 1000: the daily job (13:00 UTC) puts every named no-buyer lead without an email on the Queue tab. It tops up only as the owner pastes emails for waiting rows.
- The Leads page hides rejected leads from All leads and shows them on a Rejected tab. Nothing is deleted.
- The owner's next steps are in `docs/HANDOFF.md` section 0 (i). Do not send, approve leads or turn on sending or recontact for him.

## Task A: check the kodoai.xyz website against the emails
Why: a med spa owner may look KodoAI up after the first email. The website must not claim more than the emails do, and every claim must be true.
The OS cannot touch the website. Only the owner edits it. A session can help by opening each page (read only, browser tool) and listing every factual claim with a verdict.

What an email may say about Soban (the only confirmed facts; authority: `MedSpa/KodoAI-Cold-Outreach-Writing-Rules.md`, section Confirmed facts):
- He is the founder of KodoAI and builds custom AI systems (AI call agents, an operating system, ad automations, agentic pipelines).
- One system he built runs inquiries and intake for a firm and is in use there. The firm is not to be named, and not described as a law firm in med spa material.
- He builds systems that answer new inquiries fast, including after hours.
- As a customer he once got a call back more than a month after an inquiry and lost interest.
Not allowed anywhere: any named client; "we've worked with" or "we work with"; Rolls-Royce, Saudi Aramco, Patagonia (that work was the owner's father's at other employers, and KodoAI is not a Bluegile subsidiary); any med spa client, result, number or guarantee.

Website items flagged in the owner's ChatGPT review (unverified by me: I never saw the site; check each one):
- Hide or remove the legal page and its navigation links (the owner intends to).
- "Systems we have already built end to end": replace unless every claim shown can be proved.
- Med spa examples that read like finished client deployments: label as illustrations or remove.
- Absolutes and outcome claims ("no consult booked that cannot be honored", anything that implies guaranteed results): remove.
- Assumptions that every visitor loses inquiries, adds coordinator hours or gets most inquiries through Instagram: remove.
- Statements about delivery, integrations, privacy and support: they must match what KodoAI can really provide.
- The paid diagnostic and the shadow-mode test shown as the standard process: ask the owner if that is really how he works; the copy must match.
- Wanted: present KodoAI as a custom AI and software partner for med spas; lead with outcomes the buyer understands; show inquiry to booking, capacity and rebooking as examples of work, scoped per practice; explain the first engagement (conversation, assessment, agreed scope, build, testing, support); a short founder section with only supportable experience; an illustrative demo only if clearly labelled as fictional.
Open question for the owner: is his father actively involved in KodoAI? Only say so on the site if it is true and the role is described accurately.
Output wanted: a table of claim, page, verdict (true and provable, reword, remove), proposed wording. Then the owner edits the site.

## Task B: Notion leftovers
Pages (Notion):
- Tracker: https://app.notion.com/p/462cc5546c5082b3bab2818d126b4029 (now has a banner linking to the two pages below).
- Current rules: https://app.notion.com/p/428cc5546c508124baffe25ac1c74f4e ("Touch 1 rules (current, 2026-11-30)").
- Archive of the old rules: https://app.notion.com/p/428cc5546c5081d396def20bddb71a5f (retired, kept word for word).
Already done: old rules archived, new rules written, credibility section and old templates removed from the tracker body. The Batch01 to Batch03 databases and rows were NOT touched and must stay as they are (they hold the history of sent emails, including the old line).
Leftovers for the owner to decide, then a session can do the edit:
1. The "Which database is live" callout on the tracker still says to write new prospects to Batch03. The OS now holds new leads (Batch 03 is full, Batch 04 is filling). Reword it, or keep it until Batch 03 has about 100 unique sends.
2. The "Signal-led requirements" and "Relevance-led requirements" lists and "Evidence and database fields" still use those words. They are research notes (private call prep) now, not email text. Reword if wanted.
3. Step 5 still tells the reader to log sends by hand in Batch03 and set Next Follow-ups. Decide whether the OS replaces the manual log.
4. The workspace page "Operating Rules" (Document Hub) was not checked; a search for the old line found no match there.
Rules for editing Notion: never delete, move or edit rows of the Batch databases; archive instead of deleting; no email addresses or keys in pages.

ChatGPT project copies: the six files in `MedSpa/` were uploaded there and are now stale. The owner re-uploads: `KodoAI-Cold-Outreach-Writing-Rules.md`, `KodoAI-Med-Spa-ChatGPT-Operating-Guide.md`, `Med-Spa-Touch-1-Research-Master-Prompt.md`, `MedSpa-Project-Memory.md`, `medspa-three-touch-playbook.md`, `Med-Spa-Follow-Up-Master-Prompt.md`.

## Task C: finish the online access (Vercel, started 2026-12-01)
Done: the web app is deployed to Vercel (project `gtm-os-web`, account schwifty101) and answers at https://gtm-os-web-woad.vercel.app. The Supabase public URL and key are set as Vercel env vars. GitHub Actions CI is green (`.github/workflows/ci.yml`); `deploy-web.yml` is in place and skips itself until `VERCEL_TOKEN` exists. GitHub secrets `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` are set. The web app is browser-only (publishable key plus the owner's login, the database allows only soban@kodoai.xyz), so hosting it online holds no server secret.
UPDATE 2026-12-01 (later): everything below is DONE: DNS and Supabase URL settings set, `VERCEL_TOKEN` set, https://os.kodoai.xyz is live over https and verified, Supabase sign-ups are off, and `deploy-web.yml` ran green end to end (it deploys `web/` to production on a push to main that changes `web/`, or by hand: `gh workflow run deploy-web.yml --repo Schwifty101/KodoAI-GTM-OS`). One fix made on the way: the Vercel project Node version was `26.x`, which `vercel build` refuses; it is now `24.x` (set with `vercel api /v9/projects/gtm-os-web -X PATCH -f nodeVersion=24.x`). Only open item: the owner logs in once at https://os.kodoai.xyz with soban@kodoai.xyz to confirm the email link lands on the live site.
Original steps (kept for the record):
1. Cloudflare DNS for kodoai.xyz: TXT `_vercel` = `vc-domain-verify=os.kodoai.xyz,713431e2e9bda12df1db`, and CNAME `os` = `2c62117638aa0d09.vercel-dns-017.com` with the proxy OFF (grey cloud). Then verify: `cd web && vercel api -X POST /v9/projects/gtm-os-web/domains/os.kodoai.xyz/verify`, and open https://os.kodoai.xyz.
2. Supabase, Authentication, URL Configuration: Site URL `https://os.kodoai.xyz`; Redirect URLs add `https://os.kodoai.xyz/**` and `https://gtm-os-web-woad.vercel.app/**` (keep localhost); turn off Allow new users to sign up if it is on. Without this the login email link points at localhost.
3. Create a Vercel token at vercel.com/account/tokens, then run `gh secret set VERCEL_TOKEN --repo Schwifty101/KodoAI-GTM-OS` and paste it. After that every push to main that changes `web/` deploys to production.
4. Then check: the login email link opens the live site and the pages load with the owner's data.
Note: `vercel link` wrote a short-lived `VERCEL_OIDC_TOKEN` into the git-ignored `web/.env.local`; harmless, never commit that file.

## Small parked follow-ups (none blocks anything)
- `batches.draft_instruction` is gone (migration 0020 applied). Nothing else pending in the database.
- Approved drafts are not re-checked at send time (decided not to build: drafts are checked when created and when edited).
- The By opener table on Metrics is overall and follows the Angles batch filter. With about 100 sends per opener only large differences show: judge by what replies say, and run at least two batches per opener.
- The 2 capacity leads in Batch 03 have no Touch 1 text yet (reject reason "no first email text for this focus yet"). A later test needs capacity and rebooking openers.
- A greeting for a name like "Dr Jane" (no period) would read "Dr,"; none exists today.
- Once the Batch 03 role-address contact passes 60 days (about 2026-12-16), a Batch-03-only `recontact` run with allowance 0 refuses until that row is handled.
- Hunter free credits reset next month; autopilot is ON but paused "out of credits" until Resume (set its limit first).
- To build: a minimum gap between sends. Today each email gets a uniformly random time between the moment the 60-second check schedules it and 16:00 in the lead's local time (`pick_send_at` and `schedule_approved` in `gtm/send.py`). There is no minimum gap, so emails can land seconds apart, and starting late in the day squeezes the whole day's allowance into the time left. Idea: keep at least N minutes between two sends of one mailbox (the owner picks N, for example 5), with a test. Owner tip until then: press Start sending in the morning.
- To build: show results on the Queue tab. The queue job removes rows it has processed, stores a verified email on the lead, and throws a failed paste away without a record or a reason (a failure can be a Hunter result that is not valid or scores under 75, a role address, or a saved title that is not a decision-maker; `verify_lead` in `gtm/sheet_verify.py`). Idea: keep processed rows at the bottom of the tab with `verified` or `failed`, the email the owner typed and the reason; keep failed emails and reasons in `sheet_rows` (a new column needs a migration and the owner's yes). Recovery today: Google Sheet version history (File, Version history).
- Open question for the owner: on 2026-12-01 four Queue leads were verified (Flawless Aesthetics & Wellness, Elevate Wellness & Med Spa, BeautyWorx MedSpa, A New You Aesthetic) and four failed (Visionary Aesthetics, Revitalize Medi-Spa, LIT & Aesthetics Spa, X Factor MD Med Spa). Run signals and select on the four verified leads so they join the next batch? Retry any failed one?
- Design, plan and review notes: `docs/superpowers/specs/2026-11-29-touch1-rewrite-design.md`, `docs/superpowers/plans/2026-11-30-touch1-rewrite.md`.
