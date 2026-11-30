// Pure checks for web/lib/jobsView.ts (the Settings page's Jobs sections). No database, no network.
// Run: cd web && npx tsx scripts/jobsview_unit.mts
import assert from "node:assert/strict";
import { CONFIRM_KINDS, type JobRow } from "../lib/runnow";
import { JOB_KINDS, jobName } from "../lib/jobNames";
import { JOB_STATUS_WORDS, RUN_INFO, confirmText, groupByKind, jobLine, jobStatusKind, jobStatusWord, lastRunLine, openCount, runInfo, sectionNote, whenText } from "../lib/jobsView";

let n = 0;
const job = (kind: string, status: string, created_at: string, over: Partial<JobRow> = {}): JobRow => ({
  id: `j${++n}`, kind, status, payload: { argv: [] }, result: null, error: null, created_at, finished_at: null, ...over,
});
const day = (d: number, h = 12) => `2026-11-${String(d).padStart(2, "0")}T${String(h).padStart(2, "0")}:05:30.123456+00:00`;

// status words and badge kinds: plain, one per worker status, nothing raw
assert.deepEqual(Object.keys(JOB_STATUS_WORDS), ["queued", "running", "done", "failed", "cancelled", "paused_budget"], "the six worker statuses");
assert.equal(jobStatusWord("queued"), "Waiting", "queued is Waiting");
assert.equal(jobStatusWord("paused_budget"), "Paused, over budget", "paused_budget has no underscore");
assert.equal(jobStatusWord("weird_new"), "weird new", "unknown status: underscores to spaces");
assert.equal(jobStatusWord(null), "n/a", "null status is n/a");
assert.equal(jobStatusKind("done"), "ok", "done is ok");
assert.equal(jobStatusKind("failed"), "bad", "failed is bad");
assert.equal(jobStatusKind("paused_budget"), "warn", "paused for budget is a warning");
assert.equal(jobStatusKind("queued"), "wait", "queued is wait");
assert.equal(jobStatusKind("running"), "wait", "running is wait");
assert.equal(jobStatusKind("cancelled"), "idle", "cancelled is idle");
assert.equal(jobStatusKind("weird_new"), "idle", "unknown status is idle");

// whenText: UTC, month name, no ISO noise
assert.equal(whenText("2026-11-28T14:05:30.123456+00:00"), "28 Nov, 14:05 UTC", "UTC time with month name");
assert.equal(whenText("2026-11-05T09:07:00Z"), "5 Nov, 09:07 UTC", "day has no leading zero, hour does");
assert.equal(whenText("2026-12-01T01:30:00+05:00"), "30 Nov, 20:30 UTC", "an offset is converted to UTC");
assert.equal(whenText("not a date"), "n/a", "bad date is n/a");
assert.equal(whenText(null), "n/a", "null date is n/a");

// groupByKind: newest first, at most 5 per kind, every kind present, unknown kinds dropped
const many = Array.from({ length: 7 }, (_, i) => job("clean", "done", day(10 + i)));
const g = groupByKind([...many, job("enrich", "failed", day(20)), job("clean_test", "done", day(21)), job("mystery", "done", day(22))]);
assert.deepEqual(Object.keys(g), JOB_KINDS, "one entry per job kind, in jobNames order");
assert.equal(g.clean.length, 5, "last 5 per kind");
assert.deepEqual(g.clean.map((j) => j.created_at.slice(8, 10)), ["16", "15", "14", "13", "12"], "newest first");
assert.equal(g.enrich.length, 1, "other kinds are kept apart");
assert.deepEqual(g.walk, [], "a kind with no runs is an empty list");
assert.ok(!("mystery" in g) && !("clean_test" in g), "test and unknown kinds are not sections");
assert.equal(groupByKind([], ["clean"], 2).clean.length, 0, "custom kinds work on empty input");
assert.equal(groupByKind(many, ["clean"], 2).clean.length, 2, "custom limit");

// openCount: waiting or running only
assert.equal(openCount(g), 0, "nothing open yet");
const og = groupByKind([job("clean", "queued", day(1)), job("enrich", "running", day(2)), job("signals", "paused_budget", day(3)), job("select", "failed", day(4)), job("draft", "done", day(5))]);
assert.equal(openCount(og), 2, "queued plus running; paused and finished do not count");

// sectionNote: a glance at the newest run, only when it needs attention
assert.equal(sectionNote([]), undefined, "no runs, no note");
assert.equal(sectionNote([job("clean", "done", day(2)), job("clean", "failed", day(1))]), undefined, "newest done: no note");
assert.equal(sectionNote([job("clean", "failed", day(2)), job("clean", "done", day(1))]), "Last run failed", "newest failed");
assert.equal(sectionNote([job("clean", "running", day(2))]), "Running", "running");
assert.equal(sectionNote([job("clean", "queued", day(2))]), "Waiting", "queued");
assert.equal(sectionNote([job("clean", "paused_budget", day(2))]), "Paused, over budget", "paused");
assert.equal(sectionNote([job("clean", "done", day(1)), job("clean", "failed", day(3))]), "Last run failed", "order of input does not matter");

// jobLine: what the runs table shows
const done = jobLine(job("import-sheet", "done", day(4), { payload: { argv: ["--sheet-id", "S1"] }, result: { output: "\n  \nWould import 12 rows\nsecond line" } }));
assert.equal(done.statusWord, "Done", "status word");
assert.equal(done.badge, "ok", "badge kind");
assert.equal(done.when, "4 Nov, 12:05 UTC", "when");
assert.equal(done.detail, "Preview, --sheet-id S1", "a guarded kind without --confirm is a Preview");
assert.equal(done.result, "Would import 12 rows", "first non-blank output line");
assert.equal(done.resultBad, false, "a done result is not an error");
assert.equal(done.canCancel || done.canRetry, false, "a done job offers neither");
const apply = jobLine(job("import-sheet", "queued", day(4), { payload: { argv: ["--sheet-id", "S1", "--confirm"] } }));
assert.equal(apply.detail, "Apply, --sheet-id S1", "an apply drops --confirm from the text");
assert.equal(apply.result, "Waiting for the worker", "queued result");
assert.equal(apply.canCancel, true, "a queued job can be cancelled");
assert.equal(apply.canRetry, false, "a queued job cannot be retried");
assert.equal(jobLine(job("import-sheet", "done", day(4), { payload: { argv: ["--conf"] } })).detail, "Apply", "an abbreviated --conf is an apply, empty args then");
const plain = jobLine(job("enrich", "done", day(4), { payload: { argv: ["--batch", "B1"] } }));
assert.equal(plain.detail, "--batch B1", "a pass without a dry run shows only its arguments");
assert.equal(jobLine(job("followups", "done", day(4), { payload: {} })).detail, "no arguments", "no payload argv");
assert.equal(jobLine(job("followups", "done", day(4))).detail, "no arguments", "empty argv");
const failed = jobLine(job("enrich", "failed", day(4), { error: "exited: 2\nusage: gtm" }));
assert.equal(failed.result, "exited: 2", "error: first line");
assert.equal(failed.resultBad, true, "a failed result is an error");
assert.equal(failed.canRetry, true, "failed can be retried");
assert.equal(failed.canCancel, false, "failed cannot be cancelled");
const paused = jobLine(job("enrich", "paused_budget", day(4), { error: "[hunter] cap reached" }));
assert.equal(paused.canRetry, true, "paused for budget can be retried");
assert.equal(paused.resultBad, true, "paused shows its reason as a problem");
assert.equal(jobLine(job("enrich", "failed", day(4))).result, "Failed, no message", "failed without an error text");
assert.equal(jobLine(job("enrich", "running", day(4))).result, "Running now", "running result");
assert.equal(jobLine(job("enrich", "cancelled", day(4))).result, "Cancelled", "cancelled without an error text");
assert.equal(jobLine(job("enrich", "cancelled", day(4), { error: "interrupted" })).result, "interrupted", "cancelled with a reason");
assert.equal(jobLine(job("enrich", "done", day(4), { result: { output: "" } })).result, "Done, no output", "done with empty output");
assert.equal(jobLine(job("enrich", "done", day(4), { result: null })).result, "Done, no output", "done with no result");
const long = jobLine(job("enrich", "done", day(4), { result: { output: "x".repeat(300) } })).result;
assert.ok(long.length <= 100 && long.endsWith("..."), "a long line is cut with three dots");

// lastRunLine: the sheet block's "Last run" sentence
assert.equal(lastRunLine(undefined), "none yet", "no run yet");
assert.equal(lastRunLine(job("sheet-queue", "done", day(4), { result: { output: "Queue ok" } })), "Done, 4 Nov, 12:05 UTC, Queue ok", "status, when, first line");
assert.equal(lastRunLine(job("sheet-queue", "queued", day(4))), "Waiting, 4 Nov, 12:05 UTC", "an unfinished run has no result text");
assert.equal(lastRunLine(job("sheet-queue", "failed", day(4), { error: "boom" })), "Failed, 4 Nov, 12:05 UTC, boom", "a failure shows its error");

// RUN_INFO: every kind is described, the guarded kinds are exactly the preview/apply ones
assert.deepEqual(Object.keys(RUN_INFO).sort(), [...JOB_KINDS].sort(), "RUN_INFO covers every job kind and nothing else");
const guarded = JOB_KINDS.filter((k) => RUN_INFO[k].mode === "preview-apply");
assert.deepEqual(guarded, ["import-sheet", "sheet-queue", "sheet-paint", "recontact"], "Preview/Apply for the four guarded kinds, in jobNames order");
for (const k of guarded) assert.ok(CONFIRM_KINDS.includes(k), `${k} has a dry run to apply`);
assert.ok(CONFIRM_KINDS.includes("verify-sheet") && RUN_INFO["verify-sheet"].mode === "args-only", "verify-sheet is guarded server-side but runs per batch from arguments or the Batches page");
for (const k of JOB_KINDS) {
  const r = RUN_INFO[k];
  assert.ok(["preview-apply", "run-now", "args-only", "elsewhere"].includes(r.mode), `${k} mode`);
  if (r.mode === "run-now") assert.ok(!r.takesArgs, `${k}: a plain Run now takes no arguments`);
  if (r.mode === "args-only") assert.ok(r.takesArgs && !!r.argsHint, `${k}: needs arguments, so it has an example`);
  if (r.mode === "args-only" || r.mode === "elsewhere") assert.ok(!!r.where?.href.startsWith("/") && r.where.text.length > 10, `${k}: says where it normally runs`);
  if (r.takesArgs) assert.ok(!!r.argsHint, `${k}: arguments come with an example`);
}
assert.equal(runInfo("recontact")?.paid, true, "recontact spends Hunter credits");
assert.equal(runInfo("clean")?.paid, false, "clean is free");
assert.equal(runInfo("draft")?.paid, false, "draft is fixed text, no model call");
assert.equal(runInfo("followups")?.paid, false, "follow-ups are fixed text, no model call");
assert.equal(runInfo("replies")?.paid, true, "replies still use a model");
assert.equal(runInfo("check-drafts")?.mode, "run-now", "check-drafts runs with one click");
assert.equal(runInfo("redraft")?.mode, "elsewhere", "redraft needs a batch and runs from the Drafts page");
assert.equal(runInfo("redraft")?.paid, false, "redraft only resets to the fixed text, no model call");
assert.equal(runInfo("nope"), undefined, "unknown kind has no run info");
assert.equal(runInfo("clean_test")?.mode, "args-only", "a _test kind is described like its base kind");

// confirmText: plain, names the job, never a price
const c1 = confirmText("replies", []);
assert.equal(c1.split("\n")[0], `Run "${jobName("replies")}" now?`, "first line names the job in plain words");
assert.ok(c1.includes("It can spend credits"), "a paid kind says so");
assert.ok(!confirmText("clean", []).includes("spend"), "a free kind does not");
assert.ok(confirmText("enrich", ["--batch", "B1", "--limit", "5"]).includes("Arguments: --batch B1 --limit 5"), "arguments are shown");
const cp = confirmText("recontact", ["--limit", "5"]);
assert.ok(cp.includes("only previews") && !cp.includes("spend"), "a guarded kind without --confirm is a preview and costs nothing");
const ca = confirmText("recontact", ["--limit", "5", "--confirm"]);
assert.ok(ca.includes("applies for real") && ca.includes("spend credits"), "--confirm on a paid guarded kind: applies and spends");
assert.ok(confirmText("sheet-paint", ["--conf"]).includes("applies for real"), "an abbreviated --conf is an apply");
assert.ok(!/\$\d/.test(confirmText("enrich", [])), "no price in a confirm");

console.log("jobsview_unit: all asserts passed");
