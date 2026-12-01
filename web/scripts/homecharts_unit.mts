// Pure-logic checks for web/lib/homeCharts.ts (chart rows and plain text for the Home page). No database, no network.
// Run: cd web && npx tsx scripts/homecharts_unit.mts (also under TZ=Asia/Karachi and TZ=America/Los_Angeles)
import { autopilotLine, batchBars, countStatuses, funnelRows, homeWarnings, nextLabel, sendsPerDay } from "../lib/homeCharts";
import type { OutreachBatch } from "../lib/batches";

let failed = 0;
function check(name: string, cond: boolean) {
  if (cond) console.log(`ok ${name}`);
  else { failed++; console.log(`FAIL ${name}`); }
}

// countStatuses
const c = countStatuses([{ status: "scraped" }, { status: "scraped" }, { status: "enriched" }, { status: "rejected" }]);
check("countStatuses: counts each status", c.scraped === 2 && c.enriched === 1 && c.rejected === 1 && c.sent === undefined);

// funnelRows: pipeline stages in order, plain words, current status only
const f = funnelRows({ scraped: 40, cleaned: 25, enriched: 12, drafted: 5, rejected: 300, no_buyer: 20, bounced: 1, suppressed: 2 });
check("funnelRows: nine pipeline stages in order with plain words",
  f.rows.map((r) => r.name).join("|") === "Found|Checked|Owner found|Signal added|Chosen|Draft ready|Sent|Replied|Booked");
check("funnelRows: values are the current count, a missing status is 0",
  f.rows.map((r) => r.value).join(",") === "40,25,12,0,0,5,0,0,0");
check("funnelRows: the not usable group is counted apart, not drawn", f.notUsable === 323 && f.rows.every((r) => r.name !== "Not a fit"));
check("funnelRows: total counts every lead", f.total === 40 + 25 + 12 + 5 + 323);
check("funnelRows: empty counts give zeros and total 0", funnelRows({}).total === 0 && funnelRows({}).rows.length === 9);

// sendsPerDay: last 14 local days, newest first, today included
const noon = new Date(2026, 10, 28, 12, 0, 0); // Sat 2026-11-28 12:00 local
const at = (d: number, h: number) => new Date(2026, 10, d, h, 30, 0).toISOString();
const days = sendsPerDay([at(28, 9), at(28, 10), at(27, 23), at(15, 0), at(14, 23), at(2, 12)], noon);
check("sendsPerDay: 14 rows, today first", days.length === 14 && days[0].name === "Today" && days[1].name === "Yesterday");
check("sendsPerDay: later rows are named by weekday, day and month", days[2].name === "Thu 26 Nov" && days[13].name === "Sun 15 Nov");
check("sendsPerDay: counts by local day, 14 days back is the edge", days[0].value === 2 && days[1].value === 1 && days[13].value === 1 && days.reduce((s, r) => s + r.value, 0) === 4);
check("sendsPerDay: nothing sent gives 14 zeros", sendsPerDay([], noon).every((r) => r.value === 0));
const jan = sendsPerDay([], new Date(2027, 0, 3, 12));
check("sendsPerDay: crosses a month and year", jan[3].name === "Thu 31 Dec" && jan[13].name === "Mon 21 Dec");
check("sendsPerDay: a last argument changes the number of days", sendsPerDay([], noon, 3).length === 3);

// batchBars: numbered, drafts written (drafted or further), first emails sent (sent or further)
const b: OutreachBatch = { batch_no: 3, leads: 37, base: 32, selected: 20, approved: 0, drafted: 5, sent: 2, replied: 1, skipped: 0, skippedBy: {} };
const bars = batchBars(b);
check("batchBars: three bars with plain labels", bars !== null && bars.map((x) => x.label).join("|") === "Numbered into the batch|Drafts written|First emails sent");
check("batchBars: drafts and sends count leads that moved on", bars!.map((x) => x.value).join(",") === "37,8,3");
check("batchBars: no open batch gives null", batchBars(null) === null);

// autopilotLine: one badge and a plain reason
const off = autopilotLine(false, "off");
const run = autopilotLine(true, "running");
const wait = autopilotLine(true, "waiting_approval");
const lim = autopilotLine(false, "paused: spend limit");
const mine = autopilotLine(false, "paused by owner");
check("autopilotLine: off is idle", off.kind === "idle" && off.word === "Off" && off.reason !== "");
check("autopilotLine: running is ok", run.kind === "ok" && run.word === "On" && run.reason !== "");
check("autopilotLine: waiting for approval is wait", wait.kind === "wait" && /approval/i.test(wait.word + wait.reason));
check("autopilotLine: a pause shows its reason in plain words", lim.kind === "warn" && lim.word === "Paused" && lim.reason === "spend limit");
check("autopilotLine: paused by the owner", mine.kind === "warn" && mine.word === "Paused" && /you/i.test(mine.reason));
check("autopilotLine: an unknown state is shown as it is", autopilotLine(true, "odd_state").reason === "odd state");

// homeWarnings: credit and budget, ended and over are bad, the rest warn
const ok = homeWarnings({ warn: null, ended: false }, { pct: 40 });
const low = homeWarnings({ warn: "Google credit is under 20 percent left", ended: false }, { pct: 40 });
const ended = homeWarnings({ warn: "Google credit has ended", ended: true }, { pct: 100.4 });
check("homeWarnings: nothing to say gives an empty list", ok.length === 0 && homeWarnings({ warn: null, ended: false }, null).length === 0);
check("homeWarnings: a credit warning is a warn", low.length === 1 && low[0].kind === "warn" && /20 percent/.test(low[0].text));
check("homeWarnings: credit ended and over budget are both bad",
  ended.length === 2 && ended.every((w) => w.kind === "bad") && /monthly budget \(100%\)/.test(ended[1].text));
check("homeWarnings: exactly 100 percent counts as over, 99 does not", homeWarnings({ warn: null, ended: false }, { pct: 100 }).length === 1 && homeWarnings({ warn: null, ended: false }, { pct: 99.9 }).length === 0);

// nextLabel
check("nextLabel: a plain next step", nextLabel({ text: "5 drafts waiting for review", href: "/drafts" }) === "Next: 5 drafts waiting for review");
check("nextLabel: nothing waiting points to Leads", nextLabel({ text: "Nothing waiting", href: "/leads" }) === "Nothing waiting: look at your leads");

if (failed) { console.log(`${failed} check(s) failed`); process.exit(1); }
console.log("homecharts_unit: all checks passed");
