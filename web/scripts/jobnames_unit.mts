// Pure checks for web/lib/jobNames.ts. No database, no network.
// Run: cd web && npx tsx scripts/jobnames_unit.mts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JOB_KINDS, JOB_NAMES, jobDescription, jobName } from "../lib/jobNames";

// the kinds the worker accepts, read from gtm/worker.py ALLOWED
const worker = readFileSync(new URL("../../gtm/worker.py", import.meta.url), "utf8");
const allowed = [...worker.match(/ALLOWED = \{([^}]*)\}/)![1].matchAll(/"([a-z-]+)"/g)].map((m) => m[1]);
assert.ok(allowed.length >= 16, `found ${allowed.length} kinds in ALLOWED`);
assert.deepEqual([...JOB_KINDS].sort(), [...allowed].sort(), "JOB_KINDS is exactly worker.py ALLOWED");
assert.ok(allowed.includes("walk") && allowed.includes("scrape"), "walk and scrape are both ALLOWED");

// the spec's names, one per line
const NAMES: Record<string, string> = {
  walk: "Scrape new areas", clean: "Check scraped businesses", enrich: "Find owners and emails", signals: "Find recent news about each business",
  select: "Choose leads and number them into batches", draft: "Write first emails", followups: "Write follow-ups",
  redraft: "Rewrite drafts with an instruction", "check-drafts": "Check drafts for problems", replies: "Read replies",
  "import-sheet": "Import the Google Sheet", "verify-sheet": "Verify the sheet's emails", "sheet-queue": "Fill the Queue tab",
  "sheet-paint": "Colour and mark the sheet", recontact: "Re-approach old contacts", scrape: "Scrape one area",
};
for (const [k, n] of Object.entries(NAMES)) assert.equal(jobName(k), n, `jobName(${k})`);
assert.deepEqual(Object.keys(NAMES).sort(), [...allowed].sort(), "the spec list matches ALLOWED");

// every kind has a one-line description that reads as a sentence
for (const k of JOB_KINDS) {
  const d = jobDescription(k);
  assert.ok(d.length > 15 && d.endsWith(".") && !d.includes("\n"), `description for ${k} is one sentence`);
  assert.ok(!/[_]/.test(JOB_NAMES[k].name + d), `no underscore in the text for ${k}`);
}

// unknown kind: readable, never throws, never an invented description
assert.equal(jobName("brand-new_kind"), "brand new kind", "unknown kind: hyphens and underscores to spaces");
assert.equal(jobDescription("brand-new_kind"), "", "unknown kind has no description");
assert.equal(jobName(null), "n/a", "null kind is n/a");

console.log("jobnames_unit: all asserts passed");
