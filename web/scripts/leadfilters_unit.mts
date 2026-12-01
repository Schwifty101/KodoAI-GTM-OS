// Pure-logic checks for web/lib/leadFilters.ts (Leads and Review pages). No database, no network.
// Run: cd web && npx tsx scripts/leadfilters_unit.mts
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import {
  NO_FILTERS, applyOps, SORTS, approveAllConfirm, approveAllLabel, batchHeading, batchLabel, batchOptions, dayMonth, groupByBatch, hasActiveFilters,
  leadOps, leadOrder, leadsSummary, outcomeWord, plural, reviewHeading, reviewSummary, runCounts, runLabel, runNumbers, runOptions, shortDate,
  shortDateTime, signalSource, skipConfirm, touchName, vectorWord, whyView, LEAD_TABS, STATUS_CHIPS, type LeadFilters, type LeadTab, type Op,
} from "../lib/leadFilters";

const F = (p: Partial<LeadFilters> = {}): LeadFilters => ({ ...NO_FILTERS, ...p });
const NR: Op = { op: "neq", col: "status", value: "rejected" }; // All leads never shows rejected leads: they have their own tab

// leadOps: the Ready to draft tab fixes status, email and verification; chips and the email toggle are not needed there
assert.deepEqual(leadOps(F(), "ready"), [
  { op: "in", col: "status", value: ["enriched", "signalled", "selected"] },
  { op: "notnull", col: "owner_email" },
  { op: "eq", col: "email_verified", value: true },
], "ready tab: status group, owner email present, email verified");
assert.deepEqual(leadOps(F({ groups: ["replied"], hasEmail: true }), "ready"), leadOps(F(), "ready"), "ready tab ignores chips and the email toggle");
assert.deepEqual(leadOps(F(), "all"), [NR], "all tab with no filters only leaves rejected leads out");

// Rejected tab: only rejected leads, same shared filters, no chips and no email toggle
const RJ: Op = { op: "eq", col: "status", value: "rejected" };
assert.deepEqual(leadOps(F(), "rejected"), [RJ], "rejected tab: only rejected leads");
assert.deepEqual(leadOps(F({ groups: ["ready"], hasEmail: true }), "rejected"), [RJ], "rejected tab ignores chips and the email toggle");
assert.deepEqual(leadOps(F({ q: " glow ", state: "TX" }), "rejected"), [RJ, { op: "ilike", col: "name", value: "%glow%" }, { op: "ilike", col: "state", value: "%TX%" }], "search and state apply on the rejected tab");
assert.ok(!leadOps(F(), "ready").some((o) => o.op === "neq" || (o.op === "eq" && o.value === "rejected")), "ready tab does not mention rejected");
assert.deepEqual([...LEAD_TABS], ["ready", "all", "rejected"] satisfies LeadTab[], "three tabs in display order");

// chips
assert.deepEqual(leadOps(F({ groups: ["ready", "replied"] }), "all"), [NR, { op: "in", col: "status", value: ["enriched", "signalled", "selected", "replied", "booked"] }], "chips join their statuses");
assert.deepEqual(leadOps(F({ groups: ["processing"] }), "all"), [NR, { op: "in", col: "status", value: ["scraped", "cleaned"] }], "one chip");
assert.deepEqual(leadOps(F({ groups: ["nonsense"] }), "all"), [NR], "an unknown chip adds nothing");
assert.deepEqual(leadOps(F({ groups: ["unusable"] }), "all"), [NR, { op: "in", col: "status", value: ["no_buyer", "suppressed", "unsubscribed", "bounced"] }], "the Not usable chip no longer lists rejected");
for (const c of STATUS_CHIPS) assert.ok(!leadOps(F({ groups: [c.id] }), "all").some((o) => o.op === "in" && o.value.includes("rejected")), `chip ${c.id} never asks for rejected on All leads`);

// text, batch, state, run, city, vector, email
assert.deepEqual(leadOps(F({ q: "  Glow  " }), "all"), [NR, { op: "ilike", col: "name", value: "%Glow%" }], "name search is trimmed and wrapped");
assert.deepEqual(leadOps(F({ q: "   " }), "all"), [NR], "blank name search adds nothing");
assert.deepEqual(leadOps(F({ batch: "3" }), "all"), [NR, { op: "eq", col: "batch_no", value: 3 }], "outreach batch number is numeric");
assert.deepEqual(leadOps(F({ batch: "none" }), "all"), [NR, { op: "isnull", col: "batch_no" }], "not in a batch yet");
assert.deepEqual(leadOps(F({ batch: "abc" }), "all"), [NR], "a bad batch value adds nothing");
assert.deepEqual(leadOps(F({ state: " tx " }), "all"), [NR, { op: "ilike", col: "state", value: "%tx%" }], "state is a trimmed contains match, as before");
assert.deepEqual(leadOps(F({ city: "Katy" }), "all"), [NR, { op: "ilike", col: "city", value: "%Katy%" }], "city contains match");
assert.deepEqual(leadOps(F({ vector: "capacity" }), "all"), [NR, { op: "eq", col: "vector", value: "capacity" }], "vector exact");
assert.deepEqual(leadOps(F({ vector: "made_up" }), "all"), [NR], "an unknown vector adds nothing");
assert.deepEqual(leadOps(F({ run: "run-id-1" }), "all"), [NR, { op: "eq", col: "batch_id", value: "run-id-1" }], "scrape run is the old batch_id");
assert.deepEqual(leadOps(F({ hasEmail: true }), "all"), [NR, { op: "notnull", col: "owner_email" }], "has email on the all tab");
assert.deepEqual(leadOps(F({ q: "a", batch: "4", state: "TX", hasEmail: true }), "all"), [
  NR, { op: "ilike", col: "name", value: "%a%" }, { op: "eq", col: "batch_no", value: 4 }, { op: "ilike", col: "state", value: "%TX%" }, { op: "notnull", col: "owner_email" },
], "filters combine in a fixed order");
assert.deepEqual(leadOps(F({ q: "a" }), "ready").slice(3), [{ op: "ilike", col: "name", value: "%a%" }], "the shared filters also apply on the ready tab");

// applyOps puts those operations on a real Supabase query; a stub fetch records the request, so no network and no key are used
const seen: string[] = [];
const stub = createClient("http://localhost:54321", "stub-key", { global: { fetch: async (url: string | URL | Request) => { seen.push(decodeURIComponent(String(url))); return new Response("[]", { headers: { "content-range": "*/0" } }); } } });
const queryFor = async (f: LeadFilters, tab: LeadTab) => { await applyOps(stub.from("leads").select("id", { count: "exact", head: true }), leadOps(f, tab)); return seen[seen.length - 1].split("/rest/v1/leads?")[1]; };
assert.equal(await queryFor(F(), "ready"), "select=id&status=in.(enriched,signalled,selected)&owner_email=not.is.null&email_verified=eq.true", "ready tab query string");
assert.equal(await queryFor(F(), "all"), "select=id&status=neq.rejected", "all tab with no filters leaves rejected leads out");
assert.equal(await queryFor(F({ state: "tx" }), "rejected"), "select=id&status=eq.rejected&state=ilike.%tx%", "rejected tab query string");
assert.equal(await queryFor(F({ groups: ["outreach"], q: "glow", batch: "none", hasEmail: true }), "all"), "select=id&status=neq.rejected&status=in.(drafted,sent)&name=ilike.%glow%&batch_no=is.null&owner_email=not.is.null", "all tab query string with chips, name, no batch and email");
assert.equal(await queryFor(F({ batch: "3", state: "tx", city: "Katy", vector: "capacity", run: "run-1" }), "all"), "select=id&status=neq.rejected&batch_no=eq.3&state=ilike.%tx%&city=ilike.%Katy%&vector=eq.capacity&batch_id=eq.run-1", "all tab query string with batch, state, city, angle and run");

// sort
assert.deepEqual(leadOrder(F()), { col: "created_at", ascending: false }, "newest first");
assert.deepEqual(leadOrder(F({ sort: "name" })), { col: "name", ascending: true }, "name A to Z");
assert.deepEqual(leadOrder(F({ sort: "review_count" })), { col: "review_count", ascending: false }, "most reviews");
assert.deepEqual(SORTS.map((s) => s.value), ["created_at", "name", "review_count"], "three sorts, as before");

// hasActiveFilters
assert.equal(hasActiveFilters(NO_FILTERS), false, "no filters");
assert.equal(hasActiveFilters(F({ sort: "name" })), false, "sort is not a filter");
assert.equal(hasActiveFilters(F({ q: "x" })), true, "name search is a filter");
assert.equal(hasActiveFilters(F({ groups: ["ready"] })), true, "a chip is a filter");
assert.equal(hasActiveFilters(F({ hasEmail: true })), true, "the email toggle is a filter");
assert.equal(hasActiveFilters(F({ run: "r" })), true, "a scrape run is a filter");

// batch labels and options
assert.equal(batchLabel(3), "Batch 03", "two digits");
assert.equal(batchLabel(12), "Batch 12", "two digits stay");
assert.equal(batchLabel(100), "Batch 100", "three digits");
assert.equal(batchLabel(null), "none", "no batch");
assert.equal(batchHeading(null), "Not in a batch yet", "heading for no batch");
assert.equal(batchHeading(4), "Batch 04", "heading for batch 4");
assert.equal(plural(1, "lead"), "1 lead", "one lead");
assert.equal(plural(0, "lead"), "0 leads", "zero leads");
assert.equal(plural(1234, "lead"), "1,234 leads", "thousands separator");
assert.deepEqual(batchOptions([3, 3, 4], 2), [
  { value: "", label: "Any batch" }, { value: "4", label: "Batch 04 (1 lead)" }, { value: "3", label: "Batch 03 (2 leads)" }, { value: "none", label: "Not in a batch yet (2 leads)" },
], "batch options: newest first, counts, no-batch last");
assert.deepEqual(batchOptions([], 0), [{ value: "", label: "Any batch" }], "no batches and none unnumbered: only Any batch");
// a picked batch stays in the list when this tab has none of it, so the box never goes blank while the filter is on
assert.deepEqual(batchOptions([3, 4], 0, "5"), [
  { value: "", label: "Any batch" }, { value: "5", label: "Batch 05 (0 leads)" }, { value: "4", label: "Batch 04 (1 lead)" }, { value: "3", label: "Batch 03 (1 lead)" },
], "a picked batch with no leads on this tab stays, with 0 leads");
assert.deepEqual(batchOptions([3], 0, "none"), [{ value: "", label: "Any batch" }, { value: "3", label: "Batch 03 (1 lead)" }, { value: "none", label: "Not in a batch yet (0 leads)" }], "a picked no-batch stays too");
assert.deepEqual(batchOptions([3], 0, "abc"), batchOptions([3], 0), "a bad picked value adds nothing");
assert.deepEqual(batchOptions([3, 3], 0, "3"), batchOptions([3, 3], 0), "a picked batch already in the list is not doubled");

// scrape runs: numbers count every run, oldest is Run 1; options list only runs that still have leads
const runs = [
  { batch_id: "c", name: "Austin TX 2026-11-20", city: "Austin", state: "TX", created_at: "2026-11-20T09:00:00Z", scraped: 12 },
  { batch_id: "a", name: "Katy TX 2026-11-10", city: "Katy", state: "TX", created_at: "2026-11-10T09:00:00Z", scraped: 40 },
  { batch_id: "b", name: "Empty TX 2026-11-15", city: "Empty", state: "TX", created_at: "2026-11-15T09:00:00Z", scraped: 0 },
  { batch_id: "d", name: "Sheet import 2026-11-22", city: null, state: null, created_at: "2026-11-22T09:00:00Z", scraped: 7 },
];
assert.deepEqual([...runNumbers(runs)], [["a", 1], ["b", 2], ["c", 3], ["d", 4]], "oldest is Run 1; an empty run keeps its number");
assert.deepEqual(runNumbers([{ ...runs[0], batch_id: "z" }, { ...runs[0], batch_id: "y" }]).get("y"), 1, "same time: the smaller id is first");
assert.equal(runLabel(runs[1], 1), "Run 1 (Katy, TX, 10 Nov)", "run label from city, state and date");
assert.equal(runLabel(runs[3], 4), "Run 4 (Sheet import 2026-11-22)", "run label falls back to the name");
const everyLead = new Map(runs.map((r) => [r.batch_id, r.scraped]));
assert.deepEqual(runOptions(runs, everyLead), [
  { value: "", label: "Any run" }, { value: "d", label: "Run 4 (Sheet import 2026-11-22), 7 leads" },
  { value: "c", label: "Run 3 (Austin, TX, 20 Nov), 12 leads" }, { value: "a", label: "Run 1 (Katy, TX, 10 Nov), 40 leads" },
], "run options: newest first, only runs with leads, count at the end");
assert.deepEqual(runOptions(runs, new Map()), [{ value: "", label: "Any run" }], "no counts yet: only Any run");
assert.deepEqual(runOptions(runs, new Map([["a", 1]]), "d"), [
  { value: "", label: "Any run" }, { value: "d", label: "Run 4 (Sheet import 2026-11-22), 0 leads" }, { value: "a", label: "Run 1 (Katy, TX, 10 Nov), 1 lead" },
], "a picked run stays in the list with 0 leads");

// run counts follow the tab: every lead in the run (batch_metrics.scraped) minus the rejected on All leads, only the rejected on Rejected, only the ready on Ready
const rejectedIds = ["a", "a", "c", "x"]; // one id per rejected lead; "x" is not a known run
const readyIds = ["a", "d"];
const countsFor = (tab: LeadTab) => [...runCounts(tab, runs, rejectedIds, readyIds)];
assert.deepEqual(countsFor("all"), [["c", 11], ["a", 38], ["b", 0], ["d", 7]], "all tab: run total minus its rejected leads");
assert.deepEqual(countsFor("rejected"), [["c", 1], ["a", 2], ["b", 0], ["d", 0]], "rejected tab: only the rejected leads");
assert.deepEqual(countsFor("ready"), [["c", 0], ["a", 1], ["b", 0], ["d", 1]], "ready tab: only the ready leads");
assert.equal(runCounts("all", runs, ["c", "c", "c", "c", "c", "c", "c", "c", "c", "c", "c", "c", "c"], []).get("c"), 0, "all tab never goes below 0 when the totals are older than the rejected list");
assert.deepEqual(runOptions(runs, runCounts("rejected", runs, rejectedIds, readyIds)), [
  { value: "", label: "Any run" }, { value: "c", label: "Run 3 (Austin, TX, 20 Nov), 1 lead" }, { value: "a", label: "Run 1 (Katy, TX, 10 Nov), 2 leads" },
], "run options on the rejected tab list only runs with rejected leads");

// the numbers in the batch choices come from the tab's own leads with no filter on top, so they match the rows you get when you pick a choice
assert.deepEqual(leadOps(NO_FILTERS, "all"), [NR], "all tab counts leave rejected out");
assert.deepEqual(leadOps(NO_FILTERS, "rejected"), [RJ], "rejected tab counts only the rejected");
assert.deepEqual(leadOps(NO_FILTERS, "ready"), leadOps(F(), "ready"), "ready tab counts the ready leads");

// dates are UTC and fixed format
assert.equal(shortDate("2026-11-26T23:30:00Z"), "26 Nov 2026", "short date");
assert.equal(dayMonth("2026-11-05T01:00:00Z"), "5 Nov", "day and month");
assert.equal(shortDateTime("2026-11-27T10:05:00Z"), "27 Nov 2026, 10:05 UTC", "date and time");
assert.equal(shortDate("2026-11-26"), "26 Nov 2026", "a plain date works");
assert.equal(shortDate(""), "n/a", "empty date");
assert.equal(shortDate("not a date"), "n/a", "bad date");
assert.equal(shortDate(null), "n/a", "null date");

// why chosen or not
assert.deepEqual(whyView({ status: "selected", select_reason: "Opened a second site.", reject_reason: null }), { chosen: "Opened a second site.", notChosen: null, pending: null }, "chosen");
assert.deepEqual(whyView({ status: "rejected", select_reason: null, reject_reason: "day_spa" }), { chosen: null, notChosen: "It is a day spa, and we only contact medical spas.", pending: null }, "rejected with a plain reason");
assert.deepEqual(whyView({ status: "rejected", select_reason: "Good fit.", reject_reason: "operator" }), { chosen: "Good fit.", notChosen: "You skipped it on the Review page.", pending: null }, "chosen, then skipped: both shown");
assert.deepEqual(whyView({ status: "enriched", select_reason: null, reject_reason: null }), { chosen: null, notChosen: null, pending: "This lead has not been through the Select step yet." }, "not decided yet");
assert.deepEqual(whyView({ status: "sent", select_reason: "  ", reject_reason: "" }), { chosen: null, notChosen: null, pending: null }, "blank strings count as empty; a sent lead has no pending text");

// signal source: the dated current signal first, else the handoff; never an invented url or date
const ev = (url: string, date?: string) => ({ text: "Opened a second clinic", url, quote: "We open in May", ...(date ? { date } : {}) });
assert.equal(signalSource(null), null, "no signal");
assert.equal(signalSource({ current_signal: null, relevant_handoff: null }), null, "no evidence items");
assert.deepEqual(signalSource({ current_signal: ev("https://www.glowmed.com/news/x", "2026-10-12"), relevant_handoff: ev("https://other.com/y") }), { url: "https://www.glowmed.com/news/x", host: "glowmed.com", date: "2026-10-12", text: "Opened a second clinic" }, "current signal wins, www is dropped");
assert.deepEqual(signalSource({ current_signal: null, relevant_handoff: ev("https://other.com/y") }), { url: "https://other.com/y", host: "other.com", date: null, text: "Opened a second clinic" }, "handoff when no current signal; no date is null");
assert.equal(signalSource({ current_signal: ev(""), relevant_handoff: null }), null, "an item with no url is not a source");
assert.equal(signalSource({ current_signal: ev("not a url"), relevant_handoff: null })?.host, "not a url", "a bad url shows as typed");

// review: grouping, headings, bulk approve and skip texts
const lead = (id: string, batch_no: number | null, approved = false) => ({ id, batch_no, approved });
const groups = groupByBatch([lead("a", 4), lead("b", 3), lead("c", null), lead("d", 3, true), lead("e", 4, true), lead("f", 3)]);
assert.deepEqual(groups.map((g) => g.batchNo), [3, 4, null], "oldest batch first, no batch last");
assert.deepEqual(groups[0].waiting.map((l) => l.id), ["b", "f"], "waiting leads keep their order");
assert.deepEqual(groups[0].approved.map((l) => l.id), ["d"], "approved leads sit apart");
assert.deepEqual(groupByBatch([]), [], "no leads, no groups");
assert.equal(reviewHeading(3, 5), "Batch 03 (5 to review)", "heading with count");
assert.equal(reviewHeading(null, 2), "Not in a batch yet (2 to review)", "heading for no batch");
assert.equal(approveAllLabel(5, 3), "Approve all 5 in this batch", "bulk label");
assert.equal(approveAllLabel(2, null), "Approve all 2 in this group", "bulk label for no batch");
assert.equal(approveAllConfirm(5, 3), "Approve 5 leads in Batch 03? They become ready for drafting. Nothing is sent.", "bulk confirm");
assert.equal(approveAllConfirm(1, null), "Approve 1 lead that is not in a batch yet? It becomes ready for drafting. Nothing is sent.", "bulk confirm for one lead, no batch");
assert.equal(skipConfirm("Glow Med Spa"), "Skip Glow Med Spa? It is marked Not a fit and will not get an email. You cannot undo this here.", "skip confirm");
assert.equal(reviewSummary(0, 0), "Nothing to review yet.", "summary: empty");
assert.equal(reviewSummary(1, 0), "1 lead is waiting for your approval.", "summary: one waiting");
assert.equal(reviewSummary(5, 0), "5 leads are waiting for your approval.", "summary: waiting");
assert.equal(reviewSummary(0, 3), "Nothing is waiting for approval. 3 approved leads are ready to draft.", "summary: only approved");
assert.equal(reviewSummary(2, 1), "2 leads are waiting for your approval. 1 approved lead is ready to draft.", "summary: both");

// leads summary
assert.equal(leadsSummary({ ready: 12, all: 1234 }), "12 leads are ready to draft, out of 1,234 in all.", "leads summary");
assert.equal(leadsSummary({ ready: 1, all: 5 }), "1 lead is ready to draft, out of 5 in all.", "leads summary, one");
assert.equal(leadsSummary({ ready: 0, all: 5 }), "No leads are ready to draft yet, out of 5 in all.", "leads summary, none ready");
assert.equal(leadsSummary({ ready: null, all: 5 }), "Counting leads.", "leads summary while counting");

// angle (vector) words
assert.equal(vectorWord("conversion_recovery"), "Conversion recovery", "vector word");
assert.equal(vectorWord("capacity"), "Capacity", "one-word vector");
assert.equal(vectorWord(null), "n/a", "no vector");

// activity words
assert.equal(touchName(1), "First email", "touch 1");
assert.equal(touchName(2), "First follow-up", "touch 2");
assert.equal(touchName(3), "Second follow-up", "touch 3");
assert.equal(touchName(4), "Email 4", "unknown touch");
assert.equal(outcomeWord("positive"), "positive reply", "outcome positive");
assert.equal(outcomeWord("opt_out"), "opted out", "outcome opt out");
assert.equal(outcomeWord("something_new"), "something new", "unknown outcome: raw with spaces");

console.log("leadfilters_unit: all asserts passed");
