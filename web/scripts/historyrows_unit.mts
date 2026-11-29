// Pure-logic checks for web/lib/historyRows.ts (the "Earlier batches (before the OS)" rows on Metrics). No database, no network.
// Run: cd web && npx tsx scripts/historyrows_unit.mts
import { earlierBatches, longDate, type LedgerRow } from "../lib/historyRows";

let failed = 0;
function check(name: string, cond: boolean) {
  if (cond) console.log(`ok ${name}`);
  else { failed++; console.log(`FAIL ${name}`); }
}

const row = (source: string, source_ref: string | null, outcome: string, last_sent_on: string | null = "2026-09-01"): LedgerRow => ({ source, source_ref, outcome, last_sent_on });
const many = (n: number, source: string, ref: string | null, outcome: string, day: string | null = "2026-09-01") => Array.from({ length: n }, () => row(source, ref, outcome, day));

// nothing in the ledger
const none = earlierBatches([]);
check("empty ledger: no batches, no sheet, no unlabelled", none.batches.length === 0 && none.sheet === 0 && none.unlabelled === 0);

// one batch, every outcome the table lets through, and where each lands
const one = earlierBatches([
  row("notion", "Batch01", "no_reply"), row("notion", "Batch01", "auto_reply"),
  row("notion", "Batch01", "replied"), row("notion", "Batch01", "negative"), row("notion", "Batch01", "opt_out"), row("notion", "Batch01", "booked"), row("notion", "Batch01", "client"),
  row("notion", "Batch01", "bounce"), row("notion", "Batch01", "do_not_contact"),
  row("notion", "Batch01", "disqualified"), row("notion", "Batch01", "unknown"),
]).batches[0];
check("one batch: label says Notion", one.label === "Batch 01 (Notion)" && one.batchNo === 1);
check("one batch: every ledger row is contacted", one.contacted === 11);
check("one batch: no reply and out of office share a column", one.noReply === 2);
check("one batch: replies of every kind share a column", one.replied === 5);
check("one batch: bounced and do not contact stay apart", one.bounced === 1 && one.doNotContact === 1);
check("one batch: disqualified and unknown fall in other", one.other === 2);
check("one batch: the buckets add up to contacted", one.noReply + one.replied + one.bounced + one.doNotContact + one.other === one.contacted);

// the real ledger shape (read 2026-11-29): 97, 89 and 32 Notion rows, 16 sheet rows
const real = earlierBatches([
  ...many(91, "notion", "Batch01", "no_reply", "2026-08-20"), ...many(5, "notion", "Batch01", "do_not_contact", "2026-09-05"), ...many(1, "notion", "Batch01", "auto_reply", "2026-08-11"),
  ...many(78, "notion", "Batch02", "no_reply", "2026-10-01"), ...many(4, "notion", "Batch02", "bounce", "2026-09-12"), ...many(6, "notion", "Batch02", "do_not_contact", "2026-10-14"), ...many(1, "notion", "Batch02", "replied", "2026-10-02"),
  ...many(30, "notion", "Batch03", "no_reply", "2026-10-17"), ...many(2, "notion", "Batch03", "bounce", "2026-10-19"),
  ...many(3, "sheet", "Newyork", "no_reply", "2026-11-18"), ...many(13, "sheet", "Utah", "no_reply", "2026-11-18"),
]);
check("real shape: three batches, oldest first", real.batches.map((b) => b.label).join("|") === "Batch 01 (Notion)|Batch 02 (Notion)|Batch 03 (Notion)");
check("real shape: contacted 97, 89, 32", real.batches.map((b) => b.contacted).join(",") === "97,89,32");
check("real shape: bounced 0, 4, 2", real.batches.map((b) => b.bounced).join(",") === "0,4,2");
check("real shape: replied 0, 1, 0", real.batches.map((b) => b.replied).join(",") === "0,1,0");
check("real shape: do not contact 5, 6, 0", real.batches.map((b) => b.doNotContact).join(",") === "5,6,0");
check("real shape: no reply or out of office 92, 78, 30", real.batches.map((b) => b.noReply).join(",") === "92,78,30");
check("real shape: last send is the latest date on file", real.batches.map((b) => b.lastSentOn).join(",") === "2026-09-05,2026-10-14,2026-10-19");

// sheet rows are not a batch: counted apart, their placeholder dates touch nothing
check("sheet rows: counted in one number, not as a batch", real.sheet === 16 && real.batches.length === 3);
const sheetOnly = earlierBatches(many(4, "sheet", "Utah", "no_reply", "2026-11-18"));
check("sheet rows alone: no batch rows at all", sheetOnly.batches.length === 0 && sheetOnly.sheet === 4);

// the OS's own ledger rows are already on Metrics from the leads: never counted here
check("os rows are ignored", earlierBatches(many(5, "os", "Batch03", "no_reply")).batches.length === 0);
check("an unknown source is ignored", earlierBatches(many(2, "csv", "Batch01", "no_reply")).batches.length === 0);

// messy source text: the batch number is found, spacing and case do not matter
const messy = earlierBatches([row("notion", "batch 2", "no_reply"), row("notion", "Batch02", "no_reply"), row("notion", " Batch 02 - Sept ", "no_reply"), row("notion", "BATCH2", "bounce")]);
check("messy text: one batch for every spelling of Batch 2", messy.batches.length === 1 && messy.batches[0].batchNo === 2 && messy.batches[0].contacted === 4);
check("messy text: nothing lost to unlabelled", messy.unlabelled === 0);

// a Notion row with no batch in its label is counted apart, never dropped and never guessed into a batch
const lost = earlierBatches([row("notion", null, "no_reply"), row("notion", "", "no_reply"), row("notion", "notion", "no_reply"), row("notion", "Batch00", "no_reply"), row("notion", "Batch01", "no_reply")]);
check("no batch label: counted as unlabelled", lost.unlabelled === 4);
check("no batch label: the labelled row still gets its batch", lost.batches.length === 1 && lost.batches[0].contacted === 1);

// dates
check("last send: a missing date is skipped, none at all is null", earlierBatches([row("notion", "Batch01", "no_reply", null), row("notion", "Batch01", "no_reply", "2026-09-02")]).batches[0].lastSentOn === "2026-09-02"
  && earlierBatches([row("notion", "Batch01", "no_reply", null)]).batches[0].lastSentOn === null);
check("longDate: day, month name, year", longDate("2026-10-19") === "19 Oct 2026" && longDate("2026-08-04") === "4 Aug 2026");
check("longDate: empty is n/a", longDate(null) === "n/a" && longDate("") === "n/a");

if (failed) { console.log(`${failed} check(s) failed`); process.exit(1); }
console.log("historyrows_unit: all checks passed");
