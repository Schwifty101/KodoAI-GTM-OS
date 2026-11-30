// Pure checks for web/lib/settingsView.ts (the Settings page's group text, spend rows and field messages). No database, no network.
// Run: cd web && npx tsx scripts/settingsview_unit.mts
import assert from "node:assert/strict";
import { GROUPS, HIDDEN_GROUPS, SETTING_FIELDS, settingDefaults } from "../lib/settings";
import { GROUP_TEXT, METER, capNote, fieldHint, fieldProblem, groupNote, pageSummary, problemKey, spendText } from "../lib/settingsView";

const field = (key: string) => SETTING_FIELDS.find((f) => f.key === key)!;

// every shown group has a plain title and a one-line hint; hidden groups are not described here
for (const [g] of GROUPS) {
  const t = GROUP_TEXT[g];
  assert.ok(t && t.title.length > 3 && t.hint.length > 20, `group ${g} has a title and a hint`);
  assert.ok(!/_/.test(t.title + t.hint), `group ${g}: no underscore in the text`);
  assert.ok(t.hint.endsWith("."), `group ${g}: the hint is a sentence`);
  assert.ok(!/[A-Z]{3,}/.test(t.title + t.hint), `group ${g}: no all-caps words`);
}
for (const g of HIDDEN_GROUPS) assert.ok(!(g in GROUP_TEXT), `hidden group ${g} is not described`);
assert.deepEqual(Object.keys(GROUP_TEXT), GROUPS.map(([g]) => g), "same groups, same order as GROUPS");

// spend meter: one row per provider, its cap key is a real setting of the right type
assert.deepEqual(METER.map((m) => m.provider), ["apify", "serper", "gemini", "hunter", "prospeo", "harvest"], "six providers");
assert.equal(METER.find((m) => m.provider === "gemini")!.name, "Gemini, reading and research", "Gemini no longer writes emails");
const defaults = settingDefaults();
for (const m of METER) {
  assert.ok(field(m.capKey), `${m.provider}: ${m.capKey} is a setting`);
  assert.equal(typeof defaults[m.capKey], "number", `${m.provider}: the cap is a number`);
  assert.ok(m.name.length > m.provider.length, `${m.provider}: the plain name says what it is for`);
}
assert.equal(spendText(1.5, "usd", ""), "$1.50", "dollars");
assert.equal(spendText(0, "usd", ""), "$0.00", "zero dollars");
assert.equal(spendText(12, "units", "queries"), "12 queries", "units with their word");
assert.equal(spendText(0.5, "units", "credits"), "0.5 credits", "a half credit stays a half");
assert.equal(spendText(0.1 + 0.2, "units", "credits"), "0.3 credits", "no float noise");
assert.deepEqual(capNote(0, 0), { kind: "bad", word: "Blocked" }, "a cap of 0 blocks the provider");
assert.deepEqual(capNote(2, 2), { kind: "warn", word: "At cap" }, "at the cap");
assert.deepEqual(capNote(3, 2), { kind: "warn", word: "At cap" }, "over the cap");
assert.equal(capNote(1, 2), undefined, "under the cap: no note");
assert.equal(capNote(0, NaN), undefined, "an unreadable cap says nothing");

// group notes: only the two switches that run by themselves
assert.equal(groupNote("Autopilot", { autopilot_on: true }), "On");
assert.equal(groupNote("Autopilot", { autopilot_on: false }), "Off");
assert.equal(groupNote("Recontact", { recontact_on: true }), "On");
assert.equal(groupNote("Recontact", {}), "Off", "missing means off");
assert.equal(groupNote("Budget", { autopilot_on: true }), undefined, "other groups have no note");

// field hint: range in words, read-only marker, the meaning of a few fields
assert.equal(fieldHint(field("walk_hour_utc")), "A whole number from 0 to 23.", "int with a range");
assert.equal(fieldHint(field("recontact_days")), "A whole number, 1 or more.", "int with a minimum");
assert.equal(fieldHint(field("monthly_budget_pkr")), "A whole number.", "int");
assert.equal(fieldHint(field("pkr_per_usd")), "A whole number.", "int");
assert.equal(fieldHint(field("paid_gemini_monthly_cap_usd")), "A number.", "float");
assert.ok(fieldHint(field("price_hunter_usd_per_credit")).includes("0 means unpriced"), "price: 0 is unpriced");
assert.ok(fieldHint(field("recontact_hunter_allowance_credits")).includes("one-off"), "allowance: a one-off budget");
assert.ok(fieldHint(field("import_hunter_allowance_credits")).includes("0 means nothing can be spent"), "allowance: 0 spends nothing");
assert.equal(fieldHint(field("allow_paid_gemini")), "", "a switch needs no hint");
assert.equal(field("sheet_queue_size").label, "Leads kept waiting on the Queue tab", "queue size is a waiting count, not a daily one");
assert.equal(field("sheet_queue_size").max, 1000, "the Queue tab can show every qualifying lead");
assert.equal(field("sheet_queue_size").min, 0);
assert.equal(settingDefaults().sheet_queue_size, 5, "default unchanged");
assert.equal(fieldHint(field("sheet_queue_size")), "The daily job adds leads until this many are waiting. Set it high to show every lead that qualifies. A whole number from 0 to 1000.");
assert.equal(fieldHint(field("sheet_id")), "", "text needs no hint");
assert.ok(fieldHint(field("autopilot_on")).startsWith("Read only"), "read-only fields say so first");
assert.ok(fieldHint(field("autopilot_state")).startsWith("Read only"), "read-only text says so first");

// field problem: only the field the error names, in plain words
assert.equal(fieldProblem(field("walk_hour_utc"), "walk_hour_utc needs a int"), "Needs a whole number from 0 to 23.");
assert.equal(fieldProblem(field("cap_apify_usd_day"), "cap_apify_usd_day needs a float"), "Needs a number.");
assert.equal(fieldProblem(field("sheet_id"), "sheet_id needs a text"), "Needs some text.");
assert.equal(fieldProblem(field("credit_end_date"), "credit_end_date needs a date"), "Needs a date written as year-month-day.");
assert.equal(fieldProblem(field("allow_paid_gemini"), "allow_paid_gemini needs a bool"), "Needs on or off.");
assert.equal(fieldProblem(field("recontact_days"), "recontact_days needs a int"), "Needs a whole number, 1 or more.");
assert.equal(fieldProblem(field("sheet_id"), "walk_hour_utc needs a int"), "", "another field's error is not shown here");
assert.equal(fieldProblem(field("sheet_id"), ""), "", "no error, no problem");
assert.equal(fieldProblem(field("sheet_id"), "network down"), "", "a non-validation error stays in the banner");
assert.equal(problemKey("walk_hour_utc needs a int"), "walk_hour_utc", "which field an error names");
assert.equal(problemKey("network down"), undefined, "a non-validation error names no field");
assert.equal(problemKey(""), undefined);

// header sentence
assert.equal(pageSummary(false, 0), "Limits, switches and every job the worker can run. Paid Gemini is off. No jobs are waiting or running.");
assert.equal(pageSummary(true, 1), "Limits, switches and every job the worker can run. Paid Gemini is allowed. 1 job is waiting or running.");
assert.equal(pageSummary(false, 3), "Limits, switches and every job the worker can run. Paid Gemini is off. 3 jobs are waiting or running.");

console.log("settingsview_unit: all asserts passed");
