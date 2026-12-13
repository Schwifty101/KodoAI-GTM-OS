Last checked: 2026-12-13

# Spikes: what each file asked and found

A spike is a small test done before building. These files are history.
They are not the current rules. For current facts, start with [docs/HANDOFF.md](../HANDOFF.md).

Status words:
- current: still true and still used.
- superseded: replaced by something newer (the replacement is named).
- decision record: it explains why a choice was made. The choice stands.

## The 18 files

| File | Question | Result | Status |
|---|---|---|---|
| [apify.md](apify.md) | What does Apify cost, and how good are its Houston results? | About $0.004 per place, plus $0.001 for the website filter. One query per tile misses about a third of the places. About 65% of places are kept by the clean rule. | current |
| [enrichers.md](enrichers.md) | Which other email keys in .env have free credits? | Prospeo had 88 credits and Tomba 25 searches. Four providers were never checked. | superseded by [owner_routes.md](owner_routes.md) (the file says so itself; Prospeo is now a default finder) |
| [fetch_fallback.md](fetch_fallback.md) | If a lead's site is blocked or gone, can Serper or Apify still get the page? | Both work. The order is Serper first, then Apify. | decision record (wired into the research finder, commit 12d9a96, per the file) |
| [funnel.md](funnel.md) | How much does 200 ready leads a week cost, and what did the owner decide? | About 63% survive cleaning. Hunter alone gives a verified decision-maker on about 9% of domains. Owner chose: do not buy Hunter yet, use free Apify credit only. | superseded (the file's own banner dated 2026-11-12). Ramp and Hunter numbers moved on; see [owner_routes.md](owner_routes.md) and CLAUDE.md, Sending |
| [gmail.md](gmail.md) | What are the Gmail limits, and does the Gmail setup work? | Workspace allows 2,000 messages a day. Reputation is the real limit. Draft creation was verified on 2026-11-10. | current for the limits. Its "Still unverified live" list is stale: HANDOFF.md line 136 says send, replies and threading were verified on 2026-11-14 |
| [hunter.md](hunter.md) | How well does Hunter Domain Search find owners? | 42% of domains give any email. Only 9% give a verified decision-maker. Titles are missing on 55% of emails. | current as a measurement (Nov 10 sample of 45). Domain Search is now opt-in only, see [owner_routes.md](owner_routes.md) |
| [llm.md](llm.md) | Are the Groq and Gemini free tiers dependable? | Groq worked 20 of 20. Gemini free worked 10 of 20. The file chose Groq first. | superseded (the file's own banner). Vertex Gemini is now first and Groq is the fallback; see `gtm/llm.py` and HANDOFF.md section 7 |
| [owner_lever.md](owner_lever.md) | Does finding the owner's name first, then the email, beat 9%? | Names were found for 24 of 45 (53%). Only 4 of 45 became verified emails. The bottleneck is name to email. | decision record (set the finder order site, search, hunter). Later widened by [owner_routes.md](owner_routes.md) |
| [owner_routes.md](owner_routes.md) | Which routes find an owner's name and verified email? | Researcher and Prospeo were built as default finders. Hunter Domain Search, Harvest and others are opt-in or unused. | current (matches the finder list in CLAUDE.md) |
| [sending_history.md](sending_history.md) | What did past sending from soban@kodoai.xyz look like? | 218 first emails in 3 batches, about 5.5% bounced, no positive replies. | current as history. Its settings block is superseded by CLAUDE.md, Sending (ramp 20, +3 a day, cap 40) |
| [signals_dry_run.md](signals_dry_run.md) | Can website-only evidence give a dated buying signal? | 0 of 6 leads had a dated signal. Most only had a generic booking handoff. | decision record |
| [tile_tuning.md](tile_tuning.md) | How many Maps queries per tile pay off? | "med spa" first, "aesthetics clinic" second, drop "botox". Cap 40. | current. `gtm/settings_store.py` has `walk_queries` "med spa,aesthetics clinic", `walk_max_places` 40, `walk_escalate_at` 0.8 |
| [tile_verification.md](tile_verification.md) | Are the city tiles in metros.csv real places? | 1,285 checked. 14 fixed. 8 flagged ones accepted. | decision record. The CSV and cache it mentions are gone from disk (checked 2026-12-13), as HANDOFF.md asked |
| [geoapify.md](geoapify.md) | Can Geoapify (OpenStreetMap data) be a lead source? | Storing is allowed. No ratings or reviews, and med spas are poorly tagged. Never tested live. | decision record, parked (see below) |
| [osm_probe.md](osm_probe.md) | Can OpenStreetMap be a lead source? | No. Only about half have a website. Few med spas by name. | decision record, rejected as primary (see below) |
| [overture_probe.md](overture_probe.md) | Can Overture Maps be a lead source? | Yes as a supplement. 60 to 63% of sampled rows are usable now. No ratings or Google ID. | decision record, parked (see below) |
| [maps_sources.md](maps_sources.md) | Is anything cheaper than Apify for Google Maps? | Serper Maps is far cheaper. On one Cary tile it reached 88% of Apify's kept places at 3.7% of the cost. | decision record. Owner decided on 2026-11-14: Apify is the default, Serper is the fallback only |
| [google_maps_terms.md](google_maps_terms.md) | Can we store data from the official Google Places API? | No. Only place ID (forever) and lat/lng (30 days) may be kept. | decision record. No Google Places data is stored |

## Rejected or parked source options

Owner decision, 2026-11-14 (HANDOFF.md line 115): Apify is the default scrape provider. Serper Maps is the fallback only. No Google Places API data is stored.

- [google_maps_terms.md](google_maps_terms.md): rejected. Google's rules allow keeping only place ID and 30 days of lat/lng, not names, websites or ratings. `gtm/places.py` exists but is parked and unused.
- [maps_sources.md](maps_sources.md): Serper Maps was cheaper and passed the one-tile test. It was built as a fallback (`gtm/serper_maps.py` exists, with the `scrape_provider` setting). Apify stays the default.
- [geoapify.md](geoapify.md): parked. It is OpenStreetMap data with no ratings and weak med spa tags. It was never run, because no key was ever set up.
- [osm_probe.md](osm_probe.md): rejected as a main source. Only about half of rows have a website. It could only add a discovery list.
- [overture_probe.md](overture_probe.md): parked. It has results (Manhattan and Houston probes, plus a 30-row precision check). It is a possible free supplement. `scripts/overture_probe.py` exists. No Overture leads were built into the pipeline (no overture code in `gtm/`).

## Questions

- Hunter free credits and the Serper credit price in these files are old (Nov 2026). They are unverified today.
- Whether the owner still wants Overture parked or wants a small build: not stated anywhere I could find.
