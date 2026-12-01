// Pure-logic checks for the Batches page helpers in web/lib/batches.ts. No database, no network:
// batches.ts imports the Supabase client, so dummy env values let it load; nothing here calls it.
// Run: cd web && npx tsx scripts/batches_unit.mts
import assert from "node:assert/strict";
import type { JobRow } from "../lib/runnow";

process.env.NEXT_PUBLIC_SUPABASE_URL ??= "http://127.0.0.1:1";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??= "unit-test-key";
const {
  argvWords, autopilotWords, batchCards, batchNext, batchState, batchesSummary, isEmptyRun, jobStatusInfo, limitInputs, outreachRows, retryArgv, retryOpen, retryWhy, skippedLine,
  money, runOrdinals, runTitle, shortDate, shortDateTime,
} = await import("../lib/batches");

let n = 0;
const job = (kind: string, status: string, argv: string[]): JobRow => ({
  id: `j${++n}`, kind, status, payload: { argv }, result: null, error: null, created_at: "2026-11-25T12:00:00Z", finished_at: null,
});

// batchCards: counts from outreachRows plus recorded spend; a batch without a spend row counts zero
const rows = outreachRows([
  { batch_no: 3, status: "selected", approved: true }, { batch_no: 3, status: "sent", approved: false }, { batch_no: 4, status: "drafted", approved: false },
], { 3: 32 });
const spend = new Map([[3, { apify_usd: 0.5, hunter_credits: 7, prospeo_credits: 2, serper_queries: 40, gemini_usd: 0.0123 }]]);
const cards = batchCards(rows, spend);
assert.deepEqual(cards.map((c) => c.batch_no), [4, 3], "newest first, order kept");
assert.equal(cards[1].leads, 34); assert.equal(cards[1].base, 32); assert.equal(cards[1].selected, 1); assert.equal(cards[1].approved, 1); assert.equal(cards[1].sent, 1);
assert.deepEqual([cards[1].apify_usd, cards[1].hunter_credits, cards[1].prospeo_credits, cards[1].serper_queries, cards[1].gemini_usd], [0.5, 7, 2, 40, 0.0123], "spend joined by batch_no");
assert.deepEqual([cards[0].apify_usd, cards[0].hunter_credits, cards[0].prospeo_credits, cards[0].serper_queries, cards[0].gemini_usd], [0, 0, 0, 0, 0], "no spend row = zero, nothing invented");
assert.equal(cards[0].drafted, 1);
assert.deepEqual(batchCards([], spend), [], "no batches, no cards");

// skipped leads: a selected lead with a reject_reason was skipped by the drafter, it is not waiting for a draft
const lots = (n: number, status: string, extra: { approved?: boolean; reject_reason?: string | null } = {}) =>
  Array.from({ length: n }, () => ({ batch_no: 5, status, approved: true, reject_reason: null, ...extra }));
const skipRows = outreachRows([...lots(98, "drafted"), ...lots(2, "selected", { reject_reason: "no_touch1_text" })]);
assert.equal(skipRows[0].leads, 100, "skipped leads still count as numbered");
assert.equal(skipRows[0].selected, 0, "a selected lead with a reject_reason is not waiting for a draft");
assert.equal(skipRows[0].approved, 0, "nor is it counted as approved");
assert.equal(batchState(skipRows[0]).state, "Sending", "98 drafted + 2 skipped: drafts are waiting to go out, not Drafting");
const skipDone = outreachRows([...lots(97, "sent"), ...lots(1, "replied"), ...lots(2, "selected", { reject_reason: "no_owner_name" })]);
assert.equal(batchState(skipDone[0]).state, "Done", "everything left is sent or skipped: Done");
const plain = outreachRows([...lots(98, "drafted"), ...lots(2, "selected")]);
assert.deepEqual([plain[0].selected, plain[0].approved], [2, 2], "a plain selected lead (no reject_reason) still waits for a draft");
assert.equal(batchState(plain[0]).state, "Drafting", "a plain selected approved lead is still Drafting");
const mixed = outreachRows([...lots(97, "drafted"), ...lots(1, "selected"), ...lots(1, "selected", { approved: false, reject_reason: "no_touch1_text" }), ...lots(1, "selected", { reject_reason: "already_contacted" })]);
assert.deepEqual([mixed[0].selected, mixed[0].approved], [1, 1], "only the selected leads WITH a reject_reason are left out of the counts");
assert.equal(batchState(mixed[0]).state, "Drafting", "one real selected lead keeps the batch Drafting");
assert.equal(outreachRows([{ batch_no: 5, status: "drafted", approved: true, reject_reason: "no_touch1_text" }])[0].drafted, 1, "reject_reason only matters for selected leads");

// skipped count and reasons: only selected leads with a reject_reason, so a card's numbers add up to its leads
assert.equal(skipRows[0].skipped, 2, "two selected leads with a reject_reason are skipped");
assert.deepEqual(skipRows[0].skippedBy, { no_touch1_text: 2 }, "reasons grouped with counts");
assert.equal(plain[0].skipped, 0, "no reject_reason: nothing skipped"); assert.deepEqual(plain[0].skippedBy, {}, "no reasons");
assert.equal(outreachRows([{ batch_no: 5, status: "sent", approved: true, reject_reason: "no_touch1_text" }])[0].skipped, 0, "a sent lead with a reject_reason is not skipped");
assert.equal(outreachRows([{ batch_no: 5, status: "drafted", approved: true, reject_reason: "no_touch1_text" }])[0].skipped, 0, "a drafted lead with a reject_reason is not skipped");
assert.equal(outreachRows([], { 6: 4 })[0].skipped, 0, "a base-only batch has none");
assert.deepEqual([mixed[0].skipped, mixed[0].skippedBy], [2, { no_touch1_text: 1, already_contacted: 1 }], "several reasons, one each");
assert.equal(batchCards(skipRows, new Map())[0].skipped, 2, "batchCards keeps the skipped count");
assert.equal(batchState(skipRows[0]).line, "100 of 100 numbered, 98 drafted, 0 sent", "the state rules are unchanged");

// skippedLine: one plain sentence for the card, empty when nothing was skipped
assert.equal(skippedLine(plain[0]), "", "nothing skipped, no line");
assert.equal(skippedLine(skipRows[0]), "2 leads skipped: There is no fixed first email for its angle yet.");
assert.equal(skippedLine(outreachRows([{ batch_no: 5, status: "selected", approved: false, reject_reason: "no_owner_name" }])[0]), "1 lead skipped: The owner's name is missing, or starts with a title such as Dr.");
const many = outreachRows([...lots(1, "selected", { reject_reason: "no_owner_name" }), ...lots(2, "selected", { reject_reason: "no_touch1_text" })]);
assert.equal(skippedLine(many[0]), "3 leads skipped: There is no fixed first email for its angle yet; The owner's name is missing, or starts with a title such as Dr.", "joined with a semicolon, most common first");

// retryWhy: paused_budget is its own label; queued or running wins; blocked comes last
const RA = retryArgv("B1");
assert.equal(retryWhy([], "B1", 0, false), "no named owners");
assert.equal(retryWhy([job("enrich", "queued", RA)], "B1", 0, false), "no named owners", "no named owners beats an open job");
assert.equal(retryWhy([], "B1", 3, false), "", "enabled");
assert.equal(retryWhy([], "B1", 3, true), "Hunter and Prospeo are both blocked");
assert.equal(retryWhy([job("enrich", "queued", RA)], "B1", 3, false), "already queued or running");
assert.equal(retryWhy([job("enrich", "running", RA)], "B1", 3, true), "already queued or running");
assert.equal(retryWhy([job("enrich", "paused_budget", RA)], "B1", 3, false), "paused on budget");
assert.equal(retryWhy([job("enrich", "paused_budget", RA)], "B1", 3, true), "paused on budget", "paused beats blocked");
assert.equal(retryWhy([job("enrich", "paused_budget", RA), job("enrich", "queued", RA)], "B1", 3, false), "already queued or running", "a live job wins over an old paused one");
assert.equal(retryWhy([job("enrich", "done", RA), job("enrich", "failed", RA)], "B1", 3, false), "", "finished jobs do not block");
assert.equal(retryWhy([job("enrich", "paused_budget", retryArgv("B2"))], "B1", 3, false), "", "another run's job");
assert.equal(retryWhy([job("enrich", "paused_budget", ["--batch", "B1"])], "B1", 3, false), "", "a plain enrich is not a retry");
assert.equal(retryWhy([job("signals", "paused_budget", RA)], "B1", 3, false), "", "another kind");
assert.equal(retryOpen([job("enrich", "paused_budget", RA)], "B1"), true, "retryOpen still counts paused_budget");
assert.equal(retryOpen([job("enrich", "done", RA)], "B1"), false);

// isEmptyRun: scraped 0 and no job naming the run
assert.equal(isEmptyRun({ batch_id: "B1", scraped: 0 }, []), true, "empty tile");
assert.equal(isEmptyRun({ batch_id: "B1", scraped: 0 }, [job("clean", "done", ["--batch", "B2"])]), true, "another run's job");
assert.equal(isEmptyRun({ batch_id: "B1", scraped: 0 }, [job("clean", "failed", ["--batch", "B1"])]), false, "a job names it, whatever its status");
assert.equal(isEmptyRun({ batch_id: "B1", scraped: 12 }, []), false, "has leads");
assert.equal(isEmptyRun({ batch_id: "B1", scraped: "0" as unknown as number }, []), true, "a numeric string from the view still counts as 0");

// limitInputs: the card starts from the stored limit
assert.deepEqual(limitInputs(5), { limit: "5", noLimit: false });
assert.deepEqual(limitInputs(0.5), { limit: "0.5", noLimit: false });
assert.deepEqual(limitInputs(0), { limit: "", noLimit: true }, "0 = no limit: box ticked, field empty so unticking cannot silently start with 0");

// runOrdinals: display-only numbering, oldest run is Run 1, whatever the input order
const ord = runOrdinals([
  { batch_id: "c", created_at: "2026-11-26T09:00:00+00:00" }, { batch_id: "a", created_at: "2026-11-24T09:00:00+00:00" }, { batch_id: "b", created_at: "2026-11-25T09:00:00+00:00" },
]);
assert.deepEqual(["a", "b", "c"].map((k) => ord.get(k)), [1, 2, 3], "oldest is Run 1");
assert.equal(ord.size, 3);
const tie = runOrdinals([{ batch_id: "y", created_at: "2026-11-24T09:00:00Z" }, { batch_id: "x", created_at: "2026-11-24T09:00:00Z" }]);
assert.deepEqual([tie.get("x"), tie.get("y")], [1, 2], "same timestamp: ordered by id so the numbers are stable");
assert.equal(runOrdinals([]).size, 0, "no runs, no numbers");
assert.deepEqual(runOrdinals([{ batch_id: "b", created_at: "2026-11-25T09:00:00Z" }, { batch_id: "a", created_at: "2026-11-24T09:00:00Z" }]).get("b"), 2, "newest-first input gives the same numbers");
assert.equal(runOrdinals([{ batch_id: "a", created_at: "2026-11-24T09:00:00.123+00:00" }, { batch_id: "b", created_at: "2026-11-24T09:00:00+00:00" }]).get("a"), 2, "fractional seconds sort after the whole second");

// shortDate and runTitle: "Run 12 (Katy, TX, 26 Nov)", the id is never shown
assert.equal(shortDate("2026-11-26"), "26 Nov"); assert.equal(shortDate("2026-11-05T10:00:00Z"), "5 Nov", "no leading zero");
assert.equal(shortDate(""), "n/a"); assert.equal(shortDate(null), "n/a"); assert.equal(shortDate("garbage"), "n/a");
assert.equal(runTitle(12, "Katy TX 2026-11-26", "2026-11-26T09:00:00Z"), "Run 12 (Katy, TX, 26 Nov)");
assert.equal(runTitle(3, "Salt Lake City UT 2026-12-01", "2026-12-01T09:00:00Z"), "Run 3 (Salt Lake City, UT, 1 Dec)", "a multi-word city keeps its words");
assert.equal(runTitle(1, "Sheet import 2026-11-24", "2026-11-24T09:00:00Z"), "Run 1 (Sheet import, 24 Nov)", "no state: name without its date, then the date");
assert.equal(runTitle(2, "Odd name", "2026-11-20T10:00:00Z"), "Run 2 (Odd name, 20 Nov)", "a name with no date uses created_at");
assert.equal(runTitle(4, "Katy TX 2026-11-26", "2026-11-27T09:00:00Z"), "Run 4 (Katy, TX, 26 Nov)", "the date in the name wins over created_at");

// batchState: the five words, then "x of 100 numbered, y drafted, z sent"
const bs = (o: Partial<{ leads: number; selected: number; approved: number; drafted: number; sent: number; replied: number }>) =>
  batchState({ leads: 100, selected: 0, approved: 0, drafted: 0, sent: 0, replied: 0, ...o });
const f1 = bs({ leads: 40, selected: 10 });
assert.equal(f1.state, "Filling"); assert.equal(f1.kind, "wait"); assert.equal(f1.line, "40 of 100 numbered, 0 drafted, 0 sent");
assert.equal(bs({ leads: 99, selected: 5, approved: 5 }).state, "Filling", "99 is still filling, even when everything is approved");
const b3 = bs({ selected: 63, approved: 0, drafted: 5 });
assert.equal(b3.state, "Full, waiting for approval"); assert.equal(b3.kind, "warn"); assert.equal(b3.line, "100 of 100 numbered, 5 drafted, 0 sent", "Batch 03 today: full, not finished");
assert.equal(bs({ selected: 63, approved: 62, drafted: 5 }).state, "Full, waiting for approval", "one unapproved lead is enough");
assert.equal(bs({ selected: 20, approved: 20, drafted: 10 }).state, "Drafting", "all approved, some still need a draft");
assert.equal(bs({ selected: 0, approved: 0, drafted: 30 }).state, "Sending", "every draft written, none sent yet: next is sending");
const sn = bs({ drafted: 20, sent: 10 });
assert.equal(sn.state, "Sending"); assert.equal(sn.kind, "ok"); assert.equal(sn.line, "100 of 100 numbered, 30 drafted, 10 sent", "drafted counts leads that have a draft, sent ones included");
const dn = bs({ sent: 60, replied: 8 });
assert.equal(dn.state, "Done"); assert.equal(dn.line, "100 of 100 numbered, 68 drafted, 68 sent", "replied leads were sent; the 32 outside the OS are counted as numbered only");
assert.equal(bs({ selected: 5, approved: 2, sent: 10 }).state, "Full, waiting for approval", "sending started but a lead still needs approval: approval first");
assert.equal(bs({}).state, "Full", "full with nothing waiting and nothing sent: no invented progress");
assert.equal(bs({ leads: 101, sent: 1 }).state, "Done", "over 100 counts as full");
assert.deepEqual(["Filling", "Full, waiting for approval", "Drafting", "Sending", "Done"].map((w) => batchNext(w)?.href ?? null), [null, "/review", "/drafts", "/send", null], "next action per state");
assert.equal(batchNext("Full"), undefined);

// batchesSummary: the page header sentence
assert.equal(batchesSummary([]), "No batch has a number yet. A lead gets one when it is chosen.");
assert.equal(batchesSummary(cards.slice(0, 1)), "Batch 04 is the newest batch. Filling: 1 of 100 numbered, 1 drafted, 0 sent.");
assert.equal(batchesSummary([{ ...cards[1], leads: 100, selected: 63, approved: 0, drafted: 5, sent: 0 }]), "Batch 03 is the newest batch. Full, waiting for approval: 100 of 100 numbered, 5 drafted, 0 sent.");

// autopilotWords: stored state to plain words; "on" wins when autopilot is off
const aw = (s: string, on: boolean) => autopilotWords(s, on);
assert.deepEqual([aw("off", false).kind, aw("off", false).word], ["idle", "Off"]);
assert.deepEqual([aw("running", true).kind, aw("running", true).word], ["ok", "Running"]);
assert.deepEqual([aw("running", false).kind, aw("running", false).word], ["idle", "Off"], "a stale running state while off reads as off");
assert.deepEqual([aw("paused by owner", false).kind, aw("paused by owner", false).word], ["idle", "Paused by you"]);
assert.equal(aw("waiting_approval", true).kind, "warn"); assert.equal(aw("waiting_approval", true).word, "Waiting for your approval");
assert.equal(aw("paused: spend limit", true).word, "Paused: spend limit reached"); assert.equal(aw("paused: spend limit", true).kind, "warn");
assert.equal(aw("paused: daily cap", true).word, "Paused: daily cap reached");
assert.equal(aw("paused: out of credits", true).kind, "bad"); assert.equal(aw("paused: out of credits", true).word, "Paused: out of credits");
assert.equal(aw("paused: errors", true).kind, "bad");
assert.equal(aw("paused: no tiles left", true).word, "Paused: no map areas left");
assert.equal(aw("paused: walk found nothing (3 in a row)", true).word, "Paused: three scrapes in a row found nothing");
assert.deepEqual([aw("paused: some new reason", true).kind, aw("paused: some new reason", true).word], ["warn", "Paused: some new reason"], "an unknown pause reason is shown, not hidden");
assert.deepEqual([aw("weird_state", true).kind, aw("weird_state", true).word], ["idle", "weird state"]);
assert.ok(aw("running", true).detail.length > 0 && aw("off", false).detail.length > 0, "every state explains itself");

// jobStatusInfo: plain word and badge kind for a job status
assert.deepEqual(["queued", "running", "done", "failed", "paused_budget", "cancelled"].map((s) => jobStatusInfo(s).word), ["Queued", "Running", "Done", "Failed", "Paused: out of budget", "Cancelled"]);
assert.deepEqual(["queued", "running", "done", "failed", "paused_budget", "cancelled"].map((s) => jobStatusInfo(s).kind), ["wait", "wait", "ok", "bad", "warn", "idle"]);
assert.deepEqual([jobStatusInfo("odd_one").kind, jobStatusInfo("odd_one").word], ["idle", "odd one"]); assert.equal(jobStatusInfo(null).word, "n/a");

// argvWords: job arguments in words, run ids replaced by run titles
const names = new Map([["B1", "Run 2 (Katy, TX, 26 Nov)"]]);
assert.equal(argvWords(["--batch", "B1", "--retry-no-buyer", "--named-only"], names), "Run 2 (Katy, TX, 26 Nov), retry, named owners only");
assert.equal(argvWords(["--batch", "GONE"], names), "a run that no longer exists", "an unknown id is never shown");
assert.equal(argvWords([], names), "n/a");
assert.equal(argvWords(["--batch", "B1", "--limit"], names), "Run 2 (Katy, TX, 26 Nov), --limit", "other flags stay as they are");

// shortDateTime and money: the labels on dates and dollars
assert.equal(shortDateTime("2026-11-26T14:05:33.123+00:00"), "26 Nov, 14:05 UTC", "Supabase timestamps are UTC");
assert.equal(shortDateTime("2026-11-26T19:05:00+05:00"), "26 Nov, 14:05 UTC", "another offset is converted, never misread");
assert.equal(shortDateTime(null), "n/a"); assert.equal(shortDateTime("nope"), "n/a");
assert.deepEqual([money(0), money(2), money(0.0123), money(0.5), money(12.345)], ["$0.00", "$2.00", "$0.0123", "$0.50", "$12.35"], "cents; four decimals only for a tiny non-zero amount");

console.log("batches_unit: all checks passed");
