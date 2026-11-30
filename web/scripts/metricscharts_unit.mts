// Pure-logic checks for web/lib/metricsCharts.ts (chart rows and plain text for the Metrics page). No database, no network.
// Run: cd web && npx tsx scripts/metricscharts_unit.mts
import { batchFunnelChart, chartMoney, costBars, dieRows, historyChart, metricsHeader, periodLabel, providerBars, providerLabel, unpricedText } from "../lib/metricsCharts";
import { unpricedUnits } from "../lib/metricsFormat";
import type { BatchFunnel, Funnel } from "../lib/dashboard";
import type { HistoryRow, Prices, Spend } from "../lib/metrics";

let failed = 0;
function check(name: string, cond: boolean) {
  if (cond) console.log(`ok ${name}`);
  else { failed++; console.log(`FAIL ${name}`); }
}

const P0: Prices = { hunter: 0, prospeo: 0, serper: 0 };

// providerLabel: plain words, unknown stays readable
check("providerLabel: known providers get a plain name", providerLabel("apify") === "Apify (scraping)" && providerLabel("hunter") === "Hunter (email lookup)" && providerLabel("gemini") === "Gemini (AI reading and research)");
check("providerLabel: unknown value falls back to spaces, empty is n/a", providerLabel("new_thing") === "new thing" && providerLabel("") === "n/a");

// unpricedUnits (metricsFormat): the same filter spendText uses
const mix: Spend = { apify: { units: 0, usd: 2 }, hunter: { units: 1.5, usd: 0 }, groq: { units: 900, usd: 0 }, prospeo: { units: 4, usd: 0 } };
check("unpricedUnits: credits with no price and no dollars", unpricedUnits(mix, P0).map((u) => u.prov).join(",") === "hunter,groq,prospeo");
check("unpricedUnits: a priced provider drops out", unpricedUnits(mix, { ...P0, hunter: 0.1 }).map((u) => u.prov).join(",") === "groq,prospeo");
check("unpricedText: plain names and units", unpricedText(mix, P0).join(" | ") === "1.5 Hunter (email lookup) credits | 900 Groq (AI backup) tokens | 4 Prospeo (email lookup) credits");

// chartMoney
check("chartMoney: zero is $0, small amounts keep four places", chartMoney(0) === "$0" && chartMoney(0.045) === "$0.0450" && chartMoney(12.5) === "$12.50");

// periodLabel
check("periodLabel: day and week", periodLabel("2026-11-23", "day") === "23 Nov" && periodLabel("2026-11-02", "week") === "2 Nov");
check("periodLabel: month and quarter", periodLabel("2026-11-01", "month") === "Nov 2026" && periodLabel("2026-10-01", "quarter") === "Q4 2026" && periodLabel("2027-01-01", "quarter") === "Q1 2027");

// batchFunnelChart: rows are stages, series are batches (newest four, oldest first)
const f = (leads: number, enriched: number, drafted: number, sent: number, replied: number): Funnel =>
  ({ leads, enriched, drafted, sent, bounced: 0, replied, positive: 0, booked: 0 });
const bf = (n: number, fn: Funnel): BatchFunnel => ({ batch_no: n, f: fn });
const one = batchFunnelChart([bf(3, f(68, 40, 5, 0, 0))]);
check("batchFunnelChart: five stages with plain names", one.rows.map((r) => r.name).join("|") === "In the batch|Owner and email found|Draft written|First email sent|Replied");
check("batchFunnelChart: one series per batch with its label", one.series.length === 1 && one.series[0].label === "Batch 03" && one.series[0].key === "b3");
check("batchFunnelChart: values are the funnel counts", one.rows.map((r) => r.b3).join(",") === "68,40,5,0,0" && one.hidden === 0);
const six = batchFunnelChart([9, 8, 7, 6, 5, 4].map((n) => bf(n, f(n, 0, 0, 0, 0))));
check("batchFunnelChart: only the newest four batches are drawn, oldest first", six.series.map((s) => s.label).join(",") === "Batch 06,Batch 07,Batch 08,Batch 09" && six.hidden === 2);
check("batchFunnelChart: no batches gives no series", batchFunnelChart([]).series.length === 0);
check("batchFunnelChart: a one sentence summary for screen readers",
  one.summary === "Batch 03: 68 in the batch, 40 with an owner and email, 5 with a draft, 0 sent, 0 replied."
  && six.summary.split("; ").length === 4 && six.summary.startsWith("Batch 09:"));

// costBars: priced dollars per batch, newest first
const sp: Spend = { apify: { units: 0, usd: 1.5 }, hunter: { units: 10, usd: 0 } };
const cb = costBars([{ batch_no: 4, spend: {} }, { batch_no: 3, spend: sp }], { ...P0, hunter: 0.05 });
check("costBars: name is the batch, value is priced dollars", cb.length === 2 && cb[0].name === "Batch 04" && cb[0].value === 0 && cb[1].name === "Batch 03" && Math.abs(cb[1].value - 2) < 1e-9);

// providerBars: priced dollars per provider, biggest first, unpriced credits listed
const pb = providerBars({ apify: { units: 0, usd: 3 }, gemini: { units: 5000, usd: 1 }, hunter: { units: 20, usd: 0 } }, P0);
check("providerBars: plain names, biggest first", pb.rows.map((r) => r.name).join("|") === "Apify (scraping)|Gemini (AI reading and research)|Hunter (email lookup)" && pb.rows[0].value === 3);
check("providerBars: credits without a price are listed, not guessed", pb.unpriced.join("|") === "20 Hunter (email lookup) credits" && pb.rows[2].value === 0);
check("providerBars: empty spend gives nothing", providerBars({}, P0).rows.length === 0 && providerBars({}, P0).unpriced.length === 0);

// dieRows: short bar names, one plain sentence each, same order as the input
const dr = dieRows([{ reason: "no_website", n: 25 }, { reason: "no_buyer: no owner found", n: 9 }, { reason: "some_new_reason_that_is_really_quite_long_indeed", n: 1 }]);
check("dieRows: short names under 28 characters, values kept", dr.rows.map((r) => r.name).join("|").startsWith("No website|No owner found|") && dr.rows.map((r) => r.value).join(",") === "25,9,1" && dr.rows.every((r) => r.name.length <= 28));
check("dieRows: the sentence comes from rejectReason", dr.notes[0].sentence === "It has no usable website, only a booking or social page or nothing at all." && dr.notes[1].sentence === "No owner could be found.");
check("dieRows: an unknown reason stays readable", dr.notes[2].sentence === "some new reason that is really quite long indeed");
check("dieRows: every known reason has a short name", ["closed", "no_website", "not_us", "not_a_clinic", "day_spa", "category", "chain", "low_yield_category", "duplicate_domain", "operator", "not_signalled", "no_email", "no_handoff", "suppressed", "already_contacted", "sheet: already contacted or suppressed", "rejected, no reason", "no_buyer: owner named", "no_buyer: no owner found"]
  .every((k) => dieRows([{ reason: k, n: 1 }]).rows[0].name.length <= 28 && !dieRows([{ reason: k, n: 1 }]).rows[0].name.includes("_")));

// historyChart: four count lines over the periods
const hr = (start: string, scraped: number, owners: number, touch1: number, replies: number): HistoryRow =>
  ({ start, scraped, owners, touch1, followups: 7, bounces: 7, replies, booked: 7, spend: {} });
const hc = historyChart([hr("2026-11-16", 10, 4, 0, 0), hr("2026-11-23", 30, 12, 5, 1)], "week");
check("historyChart: names are period labels", hc.rows.map((r) => r.name).join("|") === "16 Nov|23 Nov");
check("historyChart: three series with plain labels (Leads found is left out of the chart)", hc.series.map((s) => s.label).join("|") === "Owners found|First emails sent|Replies");
check("historyChart: values come from the history rows", hc.rows[1].owners === 12 && hc.rows[1].touch1 === 5 && hc.rows[1].replies === 1);

// metricsHeader: what this is, what state, what next
const loading = metricsHeader(null);
const none = metricsHeader({ sent: 0, replied: 0, spend: "$1.00" });
const some = metricsHeader({ sent: 40, replied: 0, spend: "$1.00" });
const replies = metricsHeader({ sent: 40, replied: 3, spend: "$1.00" });
check("metricsHeader: loading", /loading/i.test(loading.summary));
check("metricsHeader: nothing sent points to Drafts", /nothing has been sent/i.test(none.summary) && none.next.href === "/drafts");
check("metricsHeader: sent but no replies points to Batches", /40 first emails/.test(some.summary) && /no replies/i.test(some.summary) && some.next.href === "/batches");
check("metricsHeader: replies point to Replies, with the spend", /3 replies/.test(replies.summary) && /\$1\.00/.test(replies.summary) && replies.next.href === "/replies");
check("metricsHeader: one reply is singular", /1 reply\b/.test(metricsHeader({ sent: 40, replied: 1, spend: "$1.00" }).summary));

if (failed) { console.log(`${failed} check(s) failed`); process.exit(1); }
console.log("metricscharts_unit: all checks passed");
