// Pure-logic checks for web/lib/batchGroups.ts, web/components/messages/words.ts and replyCounts in web/lib/replies.ts. No database, no network.
// Run: cd web && npx tsx scripts/batchgroups_unit.mts
import assert from "node:assert/strict";
import {
  batchKey, batchLabel, bounceLine, countsLine, firstBounceLine, defaultBatchKey, draftCounts, plural, redraftScope, sameBatch, sendGroups, sendingBanner, sortedBatchNos,
} from "../lib/batchGroups";
import { laneWord, touchBadge, vectorWord } from "../components/messages/words";
import { replyCounts } from "../lib/replies";

// batchLabel, batchKey, sameBatch
assert.equal(batchLabel(3), "Batch 03", "one digit is padded");
assert.equal(batchLabel(12), "Batch 12", "two digits as is");
assert.equal(batchLabel(null), "Not in a batch yet", "null is the no-batch group");
assert.equal(batchLabel(undefined), "Not in a batch yet", "undefined too");
assert.equal(batchKey(3), "3");
assert.equal(batchKey(null), "none");
assert.ok(sameBatch(null, undefined), "null and undefined are the same group");
assert.ok(sameBatch(3, 3));
assert.ok(!sameBatch(3, null), "a number is not the no-batch group");

// sortedBatchNos: unique, newest number first, no-batch last
assert.deepEqual(sortedBatchNos([3, 4, 3, null, 1, undefined]), [4, 3, 1, null], "unique, descending, null last");
assert.deepEqual(sortedBatchNos([]), [], "empty in, empty out");
assert.deepEqual(sortedBatchNos([null]), [null], "only the no-batch group");
assert.deepEqual(sortedBatchNos([10, 9, 2]), [10, 9, 2], "numeric order, not text order");

// draftCounts
const st = (...s: string[]) => s.map((status) => ({ status }));
assert.deepEqual(draftCounts([]), { total: 0, ready: 0, held: 0, checking: 0, approved: 0 }, "empty");
assert.deepEqual(
  draftCounts(st("drafted", "drafted", "held", "edited", "approved", "scheduled", "sending")),
  { total: 7, ready: 2, held: 1, checking: 1, approved: 3 },
  "drafted is ready, edited is checking, approved and later claimed states are approved",
);

// countsLine: zero parts are left out, empty text when nothing
assert.equal(countsLine([[5, "ready to review"], [0, "held"], [2, "approved"]], "No drafts"), "5 ready to review, 2 approved", "zero parts dropped");
assert.equal(countsLine([[0, "held"]], "No drafts"), "No drafts", "all zero gives the empty text");
assert.equal(countsLine([[1, "will send"]], "x"), "1 will send", "one part");

// plural
assert.equal(plural(1, "draft"), "1 draft", "one is singular");
assert.equal(plural(0, "draft"), "0 drafts", "zero is plural");
assert.equal(plural(5, "reply", "replies"), "5 replies", "irregular plural");
assert.equal(plural(1, "reply", "replies"), "1 reply");

// defaultBatchKey: newest batch with something ready, else newest batch, else nothing
const ready = (m: Record<string, number>) => (no: number | null) => m[batchKey(no)] ?? 0;
assert.equal(defaultBatchKey([4, 3], ready({ "3": 5 })), "3", "skips a newer batch with nothing ready");
assert.equal(defaultBatchKey([4, 3], ready({ "4": 1, "3": 5 })), "4", "newest with something ready wins");
assert.equal(defaultBatchKey([4, 3], ready({})), "4", "nothing ready: newest");
assert.equal(defaultBatchKey([null], ready({})), "none", "only the no-batch group");
assert.equal(defaultBatchKey([], ready({})), "", "no batches: empty key");

// redraftScope: redraft runs per intake batch (leads.batch_id), so it can reach drafts in other outreach batches
const dt = (status: string, batch_no: number | null, batch_id: string | null) => ({ status, leads: { batch_no, batch_id } });
const touches = [
  dt("drafted", 3, "A"), dt("held", 3, "A"), dt("approved", 3, "A"), dt("edited", 3, "B"),
  dt("drafted", 4, "A"), dt("drafted", 4, "C"), dt("approved", 4, "B"),
];
assert.deepEqual(redraftScope(touches, 3), { intakeIds: ["A", "B"], inBatch: 3, elsewhere: 1 }, "approved is left alone; Batch 04's draft from intake A is hit too");
assert.deepEqual(redraftScope(touches, 4), { intakeIds: ["A", "C"], inBatch: 2, elsewhere: 2 }, "Batch 03's unapproved drafts from intake A are hit too");
assert.deepEqual(redraftScope(touches, 9), { intakeIds: [], inBatch: 0, elsewhere: 0 }, "a batch with no touches");
assert.deepEqual(redraftScope([dt("drafted", null, null)], null), { intakeIds: [], inBatch: 1, elsewhere: 0 }, "a lead with no intake batch cannot be redrafted by id");

// sendGroups: approved/scheduled go out, drafted/held/edited wait, sent today is today only, sending is stuck
const TODAY = "2026-11-28";
const tt = (status: string, sent_at: string | null = null) => ({ status, sent_at });
const g = sendGroups([
  tt("approved"), tt("scheduled"), tt("drafted"), tt("held"), tt("edited"), tt("sending"),
  tt("sent", "2026-11-28T14:00:00Z"), tt("sent", "2026-11-27T14:00:00Z"), tt("cancelled"),
], TODAY);
assert.equal(g.approved.length, 2, "approved plus scheduled will send");
assert.equal(g.waiting.length, 3, "drafted, held and edited wait for approval");
assert.equal(g.sentToday.length, 1, "only today's sent");
assert.equal(g.stuck.length, 1, "sending is stuck");
assert.equal(sendGroups([], TODAY).approved.length, 0, "empty");
assert.equal(sendGroups([tt("sent", null)], TODAY).sentToday.length, 0, "sent with no date is not today");

// sendingBanner
assert.deepEqual(sendingBanner({ on: false, paused: false, sentToday: 0, allowance: 20 }), { kind: "idle", text: "Sending is OFF" }, "off");
assert.deepEqual(sendingBanner({ on: true, paused: false, sentToday: 4, allowance: 23 }), { kind: "ok", text: "Sending is ON, 4 of 23 today" }, "on with allowance");
assert.deepEqual(sendingBanner({ on: true, paused: false, sentToday: 4, allowance: null }), { kind: "ok", text: "Sending is ON, 4 sent today" }, "on, allowance not computed yet");
assert.deepEqual(sendingBanner({ on: true, paused: true, sentToday: 4, allowance: 23 }), { kind: "bad", text: "Mailbox paused, nothing will send" }, "a paused mailbox beats on");
assert.deepEqual(sendingBanner({ on: false, paused: true, sentToday: 0, allowance: null }), { kind: "bad", text: "Mailbox paused, nothing will send" }, "paused and off");

// bounceLine
assert.equal(bounceLine(0, 0), "No emails went out in the last 7 days.", "nothing sent");
assert.equal(bounceLine(0, 31), "31 emails went out in the last 7 days. None bounced.", "none bounced");
assert.equal(bounceLine(1, 31), "31 emails went out in the last 7 days. 1 bounced (3%).", "one bounced, rounded percent");
assert.equal(bounceLine(1, 1), "1 email went out in the last 7 days. 1 bounced (100%).", "singular email");
// firstBounceLine: Touch 1 only, the rate the pause judges
assert.equal(firstBounceLine(0, 0), "First emails: none went out.", "no first emails");
assert.equal(firstBounceLine(0, 25), "First emails: 25 went out, none bounced.", "first emails, none bounced");
assert.equal(firstBounceLine(1, 25), "First emails: 25 went out, 1 bounced (4%).", "first emails, one bounced");

// words
assert.deepEqual(touchBadge("drafted"), { kind: "wait", word: "Ready to review" });
assert.deepEqual(touchBadge("edited"), { kind: "wait", word: "Checking your edit" });
assert.deepEqual(touchBadge("held"), { kind: "warn", word: "Held" });
assert.deepEqual(touchBadge("approved"), { kind: "ok", word: "Approved" });
assert.deepEqual(touchBadge("scheduled"), { kind: "ok", word: "Scheduled" });
assert.deepEqual(touchBadge("sending"), { kind: "wait", word: "Sending now" });
assert.deepEqual(touchBadge("sent"), { kind: "ok", word: "Sent" });
assert.deepEqual(touchBadge("cancelled"), { kind: "idle", word: "Skipped" });
assert.deepEqual(touchBadge("weird_new"), { kind: "idle", word: "weird new" }, "unknown falls back to the raw value, underscores as spaces");
assert.equal(vectorWord("conversion_recovery"), "Conversion recovery", "sentence case, no underscore");
assert.equal(vectorWord(null), "No angle", "no angle");
assert.equal(vectorWord(""), "No angle", "empty is no angle");
assert.equal(laneWord(true), "Written around a recent event");
assert.equal(laneWord(false), "Written around why it is relevant");

// replyCounts: same buckets as replyBucket, a non-reply counts nowhere
const rc = replyCounts([
  { status: "replied", outcome: null }, { status: "replied", outcome: "other" }, { status: "replied", outcome: "positive" },
  { status: "booked", outcome: "positive" }, { status: "unsubscribed", outcome: null }, { status: "replied", outcome: "negative" },
  { status: "bounced", outcome: null }, { status: "sent", outcome: null },
]);
assert.deepEqual(rc, { look: 2, positive: 1, booked: 1, declined: 2, bounced: 1 }, "counts per bucket");
assert.deepEqual(replyCounts([]), { look: 0, positive: 0, booked: 0, declined: 0, bounced: 0 }, "empty");

console.log("ok batchgroups_unit");
