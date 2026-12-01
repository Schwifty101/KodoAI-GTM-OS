// Pure checks for web/lib/labels.ts. No database, no network.
// Run: cd web && npx tsx scripts/labels_unit.mts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STATUS_GROUPS, REJECT_REASONS, chipStatuses, rejectReason, statusGroup, statusKind, statusWord, statusesOf, humanize } from "../lib/labels";
import { STATUSES } from "../lib/types";

// statusWord: the spec's display words, one per line
const WORDS: Record<string, string> = {
  scraped: "Found", cleaned: "Checked", enriched: "Owner found", signalled: "Signal added", selected: "Chosen", drafted: "Draft ready",
  sent: "Sent", replied: "Replied", booked: "Booked", rejected: "Not a fit", no_buyer: "No owner found", suppressed: "Do not contact",
  unsubscribed: "Opted out", bounced: "Bounced",
};
for (const [k, w] of Object.entries(WORDS)) assert.equal(statusWord(k), w, `statusWord(${k})`);
assert.deepEqual(Object.keys(WORDS).sort(), [...STATUSES].sort(), "words cover exactly the UI's 14 statuses");
assert.equal(statusWord("brand_new_status"), "brand new status", "unknown status: raw value, underscores to spaces");
assert.equal(statusWord(null), "n/a", "null status is n/a");
assert.equal(statusWord(""), "n/a", "empty status is n/a");

// the python enum and the UI list agree (no status can be left without a word)
const py = readFileSync(new URL("../../gtm/status.py", import.meta.url), "utf8");
const pyStatuses = [...py.matchAll(/=\s*"([a-z_]+)"/g)].map((m) => m[1]);
assert.deepEqual([...pyStatuses].sort(), Object.keys(WORDS).sort(), "gtm/status.py Status enum has a word for every value");

// five groups, spec order and labels
assert.deepEqual(STATUS_GROUPS.map((g) => g.label), ["Still processing", "Ready to draft", "In outreach", "Replied", "Not usable"], "group labels in order");
assert.deepEqual(STATUS_GROUPS.map((g) => g.statuses), [
  ["scraped", "cleaned"], ["enriched", "signalled", "selected"], ["drafted", "sent"], ["replied", "booked"],
  ["rejected", "no_buyer", "suppressed", "unsubscribed", "bounced"],
], "group members");
assert.deepEqual(STATUS_GROUPS.flatMap((g) => g.statuses).sort(), [...STATUSES].sort(), "every status is in exactly one group");
assert.equal(statusGroup("selected")?.label, "Ready to draft", "selected is Ready to draft");
assert.equal(statusGroup("bounced")?.label, "Not usable", "bounced is Not usable");
assert.equal(statusGroup("nope"), undefined, "unknown status has no group");
assert.deepEqual(statusesOf("ready"), ["enriched", "signalled", "selected"], "statusesOf a group id");
assert.deepEqual(statusesOf("nope"), [], "unknown group id is empty");

// chips: rejected leads have their own tab, so no chip filters on rejected (the group itself still holds it: the Home page counts the whole group)
assert.deepEqual(chipStatuses("unusable"), ["no_buyer", "suppressed", "unsubscribed", "bounced"], "Not usable chip leaves rejected out");
assert.ok(statusesOf("unusable").includes("rejected"), "the Not usable group still holds rejected for Home");
assert.deepEqual(chipStatuses("ready"), statusesOf("ready"), "other chips are their whole group");
assert.deepEqual(chipStatuses("nope"), [], "unknown chip is empty");
assert.deepEqual(STATUS_GROUPS.flatMap((g) => chipStatuses(g.id)).sort(), STATUSES.filter((s) => s !== "rejected").sort(), "chips cover every status except rejected, each once");

// badge kinds: always one of the five, unknown is idle
const KINDS = ["ok", "warn", "bad", "wait", "idle"];
for (const s of STATUSES) assert.ok(KINDS.includes(statusKind(s)), `statusKind(${s}) is a StatusBadge kind`);
assert.equal(statusKind("sent"), "ok", "sent is ok");
assert.equal(statusKind("bounced"), "bad", "bounced is bad");
assert.equal(statusKind("drafted"), "wait", "drafted is wait");
assert.equal(statusKind("rejected"), "idle", "rejected is idle");
assert.equal(statusKind("nope"), "idle", "unknown is idle");
assert.equal(statusKind(null), "idle", "null is idle");

// reject reasons: every code gtm/clean.py can write has a plain sentence
const clean = readFileSync(new URL("../../gtm/clean.py", import.meta.url), "utf8");
const fn = clean.slice(clean.indexOf("def clean_decision"), clean.indexOf("def run_clean"));
const fromFn = [...fn.matchAll(/return "([a-z_]+)"/g)].map((m) => m[1]);
const fromRun = [...clean.slice(clean.indexOf("def run_clean")).matchAll(/reason = "([a-z_]+)"/g)].map((m) => m[1]);
const cleanReasons = [...new Set([...fromFn, ...fromRun])];
assert.ok(cleanReasons.length >= 9, `found ${cleanReasons.length} reasons in clean.py`);
for (const r of cleanReasons) assert.ok(REJECT_REASONS[r], `clean.py reason ${r} has a sentence`);
// select, draft (run_draft skips) and send codes, the Review button, and the Metrics page's own strings
for (const r of ["no_email", "no_handoff", "suppressed", "already_contacted", "operator", "rejected, no reason", "no_buyer: owner named", "no_buyer: no owner found", "no_touch1_text", "no_owner_name"])
  assert.ok(REJECT_REASONS[r], `reason ${r} has a sentence`);
for (const [r, s] of Object.entries(REJECT_REASONS)) {
  assert.ok(s.length > 10 && s.endsWith("."), `sentence for ${r} is a full sentence`);
  assert.ok(!s.includes("_"), `sentence for ${r} has no underscore`);
  assert.equal(rejectReason(r), s, `rejectReason(${r}) returns its sentence`);
}
assert.equal(rejectReason("day_spa"), REJECT_REASONS.day_spa, "day_spa");
assert.equal(rejectReason("some_new_reason"), "some new reason", "unknown reason: raw value, underscores to spaces");
assert.equal(rejectReason(null), "n/a", "null reason is n/a");
assert.equal(rejectReason("   "), "n/a", "blank reason is n/a");
assert.equal(humanize("a_b_c"), "a b c", "humanize");

console.log("labels_unit: all asserts passed");
