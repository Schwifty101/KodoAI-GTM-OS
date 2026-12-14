// Pure checks for web/lib/sheet.ts (the /sheet page). No database, no network.
// Run: cd web && npx tsx scripts/sheet_unit.mts
import assert from "node:assert/strict";
import { SHEET_KINDS, idReason, isApplyJob, paintReason, pastedFromPreview, sheetArgv, sheetCounts, sheetJobs, sheetNext, sheetSummary, sheetUrl } from "../lib/sheet";
import { SETTING_FIELDS } from "../lib/settings";
import type { JobRow } from "../lib/runnow";

// argv is the same one the Settings block uses, so one Preview unlocks Apply on both pages
assert.deepEqual(sheetArgv({ sheet_id: " abc " }), ["--sheet-id", "abc"]);
assert.deepEqual(sheetArgv({ sheet_id: "" }), []);
assert.deepEqual(sheetArgv({}), []);
assert.equal(sheetUrl({ sheet_id: "a b" }), "https://docs.google.com/spreadsheets/d/a%20b");
assert.equal(sheetUrl({ sheet_id: "" }), "");

// disabled reasons
assert.ok(idReason({})); assert.equal(idReason({ sheet_id: "x" }), undefined);
assert.equal(paintReason({}), idReason({}), "no sheet id comes first");
assert.match(paintReason({ sheet_id: "x" })!, /colours/i);
assert.match(paintReason({ sheet_id: "x", sheet_writeback_on: false })!, /colours/i);
assert.equal(paintReason({ sheet_id: "x", sheet_writeback_on: true }), undefined);

// counts
const r = (queue_state: string | null, o: Partial<{ orphaned: boolean; colour_written: string | null; last_seen_at: string | null }> = {}) => ({ queue_state, orphaned: false, colour_written: null, last_seen_at: null, ...o });
const c = sheetCounts([r("waiting"), r("waiting"), r("verified"), r("failed"), r(null, { orphaned: true, colour_written: "green", last_seen_at: "2026-12-01T00:00:00Z" }), r(null, { last_seen_at: "2026-12-05T00:00:00Z" })]);
assert.deepEqual(c, { tracked: 6, waiting: 2, verified: 1, failed: 1, orphaned: 1, painted: 1, lastSeen: "2026-12-05T00:00:00Z" });
assert.deepEqual(sheetCounts([]), { tracked: 0, waiting: 0, verified: 0, failed: 0, orphaned: 0, painted: 0, lastSeen: null });

// pasted count comes from the exact line gtm/sheet_queue.py prints
assert.equal(pastedFromPreview("queue plan: verify 3 pasted (1.5 credits), ignore 0, top up 2 rows to 5; x"), 3);
assert.equal(pastedFromPreview("queue plan: verify 0 pasted (0.0 credits)"), 0);
assert.equal(pastedFromPreview("nothing"), null); assert.equal(pastedFromPreview(null), null);

// jobs
const job = (kind: string, argv: string[]): JobRow => ({ id: kind + argv.join(), kind, status: "done", payload: { argv }, result: null, error: null, created_at: "2026-12-01T00:00:00Z", finished_at: null });
const js = [job("import-sheet", ["--sheet-id", "x"]), job("sheet-paint_test", ["--sheet-id", "x", "--conf"]), job("walk", []), job("recontact", [])];
assert.deepEqual(sheetJobs(js).map((j) => j.kind), ["import-sheet", "sheet-paint_test"], "only sheet kinds, a _test kind counts");
assert.equal(isApplyJob(js[0]), false); assert.equal(isApplyJob(js[1]), true, "an abbreviated --confirm is an apply");
assert.ok(SHEET_KINDS.includes("verify-sheet"));

// header text
assert.match(sheetSummary({}, undefined), /No Google Sheet/);
assert.match(sheetSummary({ sheet_id: "x" }, undefined), /Loading/);
assert.match(sheetSummary({ sheet_id: "x" }, c), /6 rows tracked, 2 waiting/);
assert.ok(sheetNext({})); assert.equal(sheetNext({ sheet_id: "x" }), undefined);

// the switches the page edits exist as settings
for (const k of ["sheet_id", "sheet_queue_on", "sheet_queue_size", "sheet_writeback_on"]) assert.ok(SETTING_FIELDS.some((f) => f.key === k), k);

console.log("sheet_unit ok");
