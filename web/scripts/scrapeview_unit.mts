// Pure-logic checks for the Scraping page helpers in web/lib/scrape.ts. No database, no network:
// scrape.ts imports the Supabase client, so dummy env values let it load; nothing here calls it.
// Run: cd web && npx tsx scripts/scrapeview_unit.mts
import assert from "node:assert/strict";
import type { Coverage, Job } from "../lib/types";

process.env.NEXT_PUBLIC_SUPABASE_URL ??= "http://127.0.0.1:1";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??= "unit-test-key";
const {
  coverageTotals, finishedMetros, num, runTilesArgv, scrapeNext, scrapeSummary, searchCoverage, summarizeMetros, summarizeStates, tileCostNote, tileStatus, walkArgvWords, walkJobOpen,
} = await import("../lib/scrape");

let n = 0;
const tile = (metro_rank: number, metro: string, state: string, name: string, status: Coverage["status"], extra: Partial<Coverage> = {}): Coverage => ({
  id: `t${++n}`, seq: n, metro_rank, metro, state, tile: name, status, places_found: null, new_leads: null, saturated: false, queries_run: null,
  scrape_batch_id: null, error: null, started_at: null, scraped_at: null, ...extra,
});
const rows = [
  tile(1, "New York", "NY", "Manhattan", "done", { places_found: 40, new_leads: 30, saturated: true, scraped_at: "2026-11-20T10:00:00Z" }),
  tile(1, "New York", "NY", "Brooklyn", "failed", { error: "apify down" }),
  tile(1, "New York", "NJ", "Newark", "pending"),
  tile(2, "Los Angeles", "CA", "Hollywood", "done", { places_found: 10, new_leads: 5, scraped_at: "2026-11-21T10:00:00Z" }),
  tile(2, "Los Angeles", "CA", "Venice", "done", { places_found: 12, new_leads: 6 }),
  tile(3, "Houston", "TX", "Katy", "running"),
];

// existing helpers keep working
assert.equal(summarizeMetros(rows).length, 4, "New York is two rows: it spans two states");
assert.equal(finishedMetros(summarizeMetros(rows)), 1, "only Los Angeles has every tile done");
assert.equal(runTilesArgv(3).join(" "), "--tiles 3");
assert.throws(() => runTilesArgv(0)); assert.throws(() => runTilesArgv(21)); assert.throws(() => runTilesArgv(1.5));
const job = (status: string, kind = "walk"): Job => ({ id: "j", kind, payload: {}, status, run_after: "", started_at: null, finished_at: null, attempts: 0, result: null, error: null, created_at: "" });
assert.equal(walkJobOpen([job("queued")]), true, "a queued walk is open"); assert.equal(walkJobOpen([job("done"), job("queued", "enrich")]), false, "done or another kind is not open");

// coverageTotals
const t = coverageTotals(rows);
assert.deepEqual([t.total, t.pending, t.running, t.done, t.failed], [6, 1, 1, 3, 1], "tile counts by status");
assert.deepEqual([t.places, t.newLeads, t.saturated], [62, 41, 1], "places, new leads and saturated tiles add up; null counts as zero");
assert.deepEqual([t.metrosFinished, t.metrosTotal], [1, 3], "a metro is counted once even when it spans two states");
assert.deepEqual(coverageTotals([]), { total: 0, pending: 0, running: 0, done: 0, failed: 0, places: 0, newLeads: 0, saturated: 0, metrosFinished: 0, metrosTotal: 0 }, "no rows, all zero");

// summarizeStates: one row per state, alphabetical, metros inside
const st = summarizeStates(rows);
assert.deepEqual(st.map((s) => s.state), ["CA", "NJ", "NY", "TX"], "alphabetical by state code");
const ny = st.find((s) => s.state === "NY")!;
assert.deepEqual([ny.total, ny.done, ny.failed, ny.pending, ny.running], [2, 1, 1, 0, 0], "state counts");
assert.deepEqual([ny.places, ny.newLeads, ny.saturated], [40, 30, 1]);
assert.equal(ny.lastScraped, "2026-11-20T10:00:00Z");
assert.deepEqual(ny.metros.map((m) => m.metro), ["New York"]);
assert.equal(st.find((s) => s.state === "CA")!.done, 2);
assert.deepEqual(summarizeStates([]), []);

// searchCoverage: empty query shows everything with every tile
const all = searchCoverage(rows, "");
assert.deepEqual(all.map((v) => v.row.state), ["CA", "NJ", "NY", "TX"]);
assert.equal(all.reduce((s, v) => s + v.metros.reduce((m, x) => m + x.tiles.length, 0), 0), 6, "every tile is listed when nothing is typed");
assert.deepEqual(searchCoverage(rows, "   ").map((v) => v.row.state), ["CA", "NJ", "NY", "TX"], "blank is the same as empty");
const katy = searchCoverage(rows, "  KATY ");
assert.deepEqual(katy.map((v) => v.row.state), ["TX"], "trimmed and case-insensitive");
assert.deepEqual(katy[0].metros[0].tiles.map((x) => x.tile), ["Katy"]);
const brook = searchCoverage(rows, "brook");
assert.deepEqual(brook[0].metros[0].tiles.map((x) => x.tile), ["Brooklyn"], "a tile-only match lists only the matching tiles");
assert.deepEqual([brook[0].row.total, brook[0].row.failed], [2, 1], "the state's progress still counts every tile, not just the matches");
const houston = searchCoverage(rows, "houston");
assert.deepEqual(houston[0].metros[0].tiles.map((x) => x.tile), ["Katy"], "a metro match lists all its tiles");
assert.deepEqual(searchCoverage(rows, "ny").map((v) => v.row.state), ["NY"], "a state code matches its metros");
assert.deepEqual(searchCoverage(rows, "new york").map((v) => v.row.state), ["NJ", "NY"], "a metro in two states shows under both");
assert.deepEqual(searchCoverage(rows, "zzz"), [], "no match, no states");

// tileStatus: plain word and badge kind
assert.deepEqual(tileStatus("pending"), { word: "Not scraped yet", kind: "idle" });
assert.deepEqual(tileStatus("running"), { word: "Running now", kind: "wait" });
assert.deepEqual(tileStatus("done"), { word: "Done", kind: "ok" });
assert.deepEqual(tileStatus("failed"), { word: "Failed", kind: "bad" });
assert.deepEqual(tileStatus("odd" as Coverage["status"]), { word: "odd", kind: "idle" }, "an unknown status is shown, not hidden");

// num, scrapeSummary, scrapeNext
assert.equal(num(1200), "1,200"); assert.equal(num(0), "0");
assert.equal(scrapeSummary(t), "3 of 6 map areas are scraped. 1 failed and needs a retry.");
assert.equal(scrapeSummary({ ...t, failed: 0 }), "3 of 6 map areas are scraped. None failed.");
assert.equal(scrapeSummary({ ...t, failed: 2 }), "3 of 6 map areas are scraped. 2 failed and need a retry.", "plural");
assert.equal(scrapeSummary(coverageTotals([])), "No map areas are loaded yet. Run seed-coverage in the terminal first.");
assert.equal(scrapeNext(t)?.href, "#needs-attention", "failed tiles come first");
assert.equal(scrapeNext({ ...t, failed: 0 })?.href, "#run-now", "then more tiles to scrape");
assert.equal(scrapeNext({ ...t, failed: 0, pending: 0 }), undefined, "nothing left to do");
assert.equal(scrapeNext(coverageTotals([])), undefined, "no coverage, no next step here");

// walkArgvWords
assert.equal(walkArgvWords(["--tiles", "3"]), "3 tiles"); assert.equal(walkArgvWords(["--tiles", "1"]), "1 tile");
assert.equal(walkArgvWords([]), "n/a"); assert.equal(walkArgvWords(["--other"]), "--other", "unknown arguments stay as written");

// tileCostNote: typical $0.10 to $0.20 a tile, worst case $0.40 (docs/spikes/tile_tuning.md), times the number of tiles
assert.equal(tileCostNote(1), "$0.10 to $0.20 (at most $0.40)");
assert.equal(tileCostNote(3), "$0.30 to $0.60 (at most $1.20)");
assert.equal(tileCostNote(20), "$2.00 to $4.00 (at most $8.00)");

console.log("scrapeview_unit: all checks passed");
