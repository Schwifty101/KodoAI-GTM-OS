// Chart rows and plain text for the Metrics page. Pure: no supabase import, so scripts/metricscharts_unit.mts runs without env.
// Every number comes from the existing metrics.ts, dashboard.ts and metricsFormat.ts functions; this file only reshapes it for the charts.
import type { ChartRow, Series } from "@/components/ui/Charts";
import { batchLabel, type BatchFunnel } from "./dashboard";
import { humanize, rejectReason } from "./labels";
import { money, unpricedUnits } from "./metricsFormat";
import { pricedUsd, type HistoryRow, type Grain, type Prices, type Spend } from "./metrics";

const blank = (v: string | null | undefined) => v == null || v.trim() === "";
const qty = (n: number) => String(Math.round(n * 100) / 100);

const PROVIDERS: Record<string, string> = {
  apify: "Apify (scraping)", harvest: "Harvest (owner lookup)", gemini: "Gemini (AI reading and research)", groq: "Groq (AI backup)",
  hunter: "Hunter (email lookup)", hunter_import: "Hunter (sheet email checks)", prospeo: "Prospeo (email lookup)",
  serper: "Serper (web search)", serper_maps: "Serper (Maps search)",
};

/** Plain name for a cost provider; "n/a" when empty, the raw value with underscores as spaces when unknown. */
export const providerLabel = (prov: string): string => (blank(prov) ? "n/a" : PROVIDERS[prov] ?? humanize(prov));

/** Units that stay unpriced, as short plain phrases ("20 Hunter (email lookup) credits"). Groq and Gemini units are tokens. */
export const unpricedText = (s: Spend, p: Prices): string[] =>
  unpricedUnits(s, p).map(({ prov, units }) => `${qty(units)} ${providerLabel(prov)} ${prov === "groq" || prov.startsWith("gemini") ? "tokens" : "credits"}`);

/** Dollars for chart labels: a plain $0 for nothing, the usual money() otherwise. */
export const chartMoney = (n: number): string => (n === 0 ? "$0" : money(n));

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Tick text for a period start (UTC YYYY-MM-DD): "23 Nov" for a day or week, "Nov 2026" for a month, "Q4 2026" for a quarter. */
export function periodLabel(start: string, grain: Grain): string {
  const [y, m, d] = start.split("-").map(Number);
  if (grain === "month") return `${MONTHS[m - 1]} ${y}`;
  if (grain === "quarter") return `Q${Math.floor((m - 1) / 3) + 1} ${y}`;
  return `${d} ${MONTHS[m - 1]}`;
}

const STAGES = [
  { key: "leads", name: "In the batch" }, { key: "enriched", name: "Owner and email found" }, { key: "drafted", name: "Draft written" },
  { key: "sent", name: "First email sent" }, { key: "replied", name: "Replied" },
] as const;

/** Per-batch funnel: one row per stage, one stacked segment per batch (the newest `max` batches, oldest first), so each bar shows the batches that make up that stage. `batches` is newest first (dashboardRows). */
export function batchFunnelChart(batches: BatchFunnel[], max = 4): { rows: ChartRow[]; series: Series[]; hidden: number; summary: string } {
  const newest = batches.slice(0, max);
  const shown = [...newest].reverse();
  return {
    series: shown.map((b) => ({ key: `b${b.batch_no}`, label: batchLabel(b.batch_no) })),
    rows: STAGES.map((s) => ({ name: s.name, ...Object.fromEntries(shown.map((b) => [`b${b.batch_no}`, b.f[s.key]])) })),
    hidden: Math.max(0, batches.length - max),
    summary: newest.map(({ batch_no, f }) => `${batchLabel(batch_no)}: ${f.leads} in the batch, ${f.enriched} with an owner and email, ${f.drafted} with a draft, ${f.sent} sent, ${f.replied} replied`).join("; ") + ".",
  };
}

/** Allocated spend per batch as priced dollars, in the order given (newest first). Unpriced credits are listed apart (unpricedText). */
export const costBars = (rows: { batch_no: number; spend: Spend }[], p: Prices): { name: string; value: number }[] =>
  rows.map((r) => ({ name: batchLabel(r.batch_no), value: pricedUsd(r.spend, p) }));

/** Spend per provider as priced dollars, biggest first, plus the units that have no price yet. */
export function providerBars(s: Spend, p: Prices): { rows: { name: string; value: number }[]; unpriced: string[] } {
  const rows = Object.entries(s).map(([prov, v]) => ({ name: providerLabel(prov), value: pricedUsd({ [prov]: v }, p) }))
    .sort((a, b) => b.value - a.value || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return { rows, unpriced: unpricedText(s, p) };
}

const SHORT: Record<string, string> = {
  closed: "Permanently closed", no_website: "No website", not_us: "Not in the US", not_a_clinic: "Not a clinic", day_spa: "Day spa",
  category: "Not a med spa", chain: "Part of a chain", low_yield_category: "Weak category", duplicate_domain: "Same website as another",
  operator: "You skipped it", not_signalled: "Not through signals yet", no_email: "No verified email", no_handoff: "No usable angle", consumer_microsoft: "Consumer Outlook or Hotmail",
  suppressed: "On the do-not-contact list", already_contacted: "Already contacted", "sheet: already contacted or suppressed": "Sheet: already contacted",
  "rejected, no reason": "No reason saved", "no_buyer: owner named": "Owner named, no email", "no_buyer: no owner found": "No owner found",
};

/** Where leads die: a short name for each bar and the plain sentence for it, in the order given (descending). */
export function dieRows(dies: { reason: string; n: number }[]): { rows: { name: string; value: number }[]; notes: { name: string; sentence: string }[] } {
  const name = (r: string) => SHORT[r.trim()] ?? humanize(r.trim()).slice(0, 28);
  return {
    rows: dies.map((d) => ({ name: name(d.reason), value: d.n })),
    notes: dies.map((d) => ({ name: name(d.reason), sentence: rejectReason(d.reason) })),
  };
}

/** Four count lines over the history periods. Spend and the other counts stay in the Details table. */
export function historyChart(rows: HistoryRow[], grain: Grain): { rows: ChartRow[]; series: Series[] } {
  return {
    // Leads found is left out of the chart (it dwarfs the other three and squashes them); it stays in the Details table.
    series: [{ key: "owners", label: "Owners found" }, { key: "touch1", label: "First emails sent" }, { key: "replies", label: "Replies" }],
    rows: rows.map((r) => ({ name: periodLabel(r.start, grain), owners: r.owners, touch1: r.touch1, replies: r.replies })),
  };
}

const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;

/** The plain header: what the page shows, its state, and the one next step. `t` is null while loading. */
export function metricsHeader(t: { sent: number; replied: number; spend: string } | null): { summary: string; next: { href: string; label: string } } {
  if (!t) return { summary: "Loading your numbers.", next: { href: "/batches", label: "See batch progress" } };
  if (t.sent === 0) return { summary: `Nothing has been sent yet, so the results are empty. Spend recorded so far: ${t.spend}.`, next: { href: "/drafts", label: "Next: review drafts so sending can start" } };
  if (t.replied === 0) return { summary: `${n(t.sent, "first email", "first emails")} sent, no replies yet. Spend recorded so far: ${t.spend}.`, next: { href: "/batches", label: "Next: see batch progress" } };
  return { summary: `${n(t.sent, "first email", "first emails")} sent and ${n(t.replied, "reply", "replies")}. Spend recorded so far: ${t.spend}.`, next: { href: "/replies", label: "Next: read the replies" } };
}
