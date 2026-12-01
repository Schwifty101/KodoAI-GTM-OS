// Pure presentation logic for the Leads and Review pages. No supabase import, so scripts/leadfilters_unit.mts runs without env.
// Filters become a list of plain operations on existing leads columns; the page applies them to the query. Nothing here changes what a query means.
import { STATUS_GROUPS, chipStatuses, humanize, rejectReason, statusesOf } from "./labels";
import { VECTORS, type SignalRecord } from "./types";

const blank = (v: string | null | undefined): v is null | undefined | "" => v == null || v.trim() === "";

// Text helpers

/** "1 lead", "1,234 leads". */
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** "Batch 03" (outreach batch number, leads.batch_no); "none" when the lead is not numbered into a batch. */
export const batchLabel = (n: number | null | undefined): string => (n == null ? "none" : `Batch ${String(n).padStart(2, "0")}`);
export const batchHeading = (n: number | null): string => (n == null ? "Not in a batch yet" : batchLabel(n));

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const parse = (iso: string | null | undefined): Date | null => {
  if (blank(iso)) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
};
/** "26 Nov 2026" (UTC), "n/a" for an empty or bad date. */
export const shortDate = (iso: string | null | undefined): string => { const d = parse(iso); return d ? `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` : "n/a"; };
/** "26 Nov". */
export const dayMonth = (iso: string | null | undefined): string => { const d = parse(iso); return d ? `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` : "n/a"; };
/** "27 Nov 2026, 10:05 UTC". */
export const shortDateTime = (iso: string | null | undefined): string => {
  const d = parse(iso);
  return d ? `${shortDate(iso)}, ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC` : "n/a";
};

// Leads page filters

export type LeadTab = "ready" | "all" | "rejected";
/** The tabs in display order. */
export const LEAD_TABS: readonly LeadTab[] = ["ready", "all", "rejected"];
export type LeadSort = "created_at" | "name" | "review_count";
export type LeadFilters = {
  q: string; groups: string[]; batch: string; state: string; hasEmail: boolean; sort: LeadSort; run: string; city: string; vector: string;
};
export const NO_FILTERS: LeadFilters = { q: "", groups: [], batch: "", state: "", hasEmail: false, sort: "created_at", run: "", city: "", vector: "" };
export const SORTS: { value: LeadSort; label: string }[] = [
  { value: "created_at", label: "Newest first" }, { value: "name", label: "Name A to Z" }, { value: "review_count", label: "Most reviews" },
];

export type Op =
  | { op: "eq" | "neq"; col: string; value: string | number | boolean }
  | { op: "in"; col: string; value: string[] }
  | { op: "ilike"; col: string; value: string }
  | { op: "notnull" | "isnull"; col: string };

/**
 * The database filters for a tab and the filter bar. Ready to draft = status enriched, signalled or selected, with an owner email that is verified
 * (the tab fixes those, so chips and the email toggle do not apply there). Rejected = status rejected only (no chips, no email toggle); All leads
 * leaves rejected leads out, so they live on their own tab. Every column already exists on leads.
 */
export function leadOps(f: LeadFilters, tab: LeadTab): Op[] {
  const ops: Op[] = [];
  if (tab === "ready") ops.push({ op: "in", col: "status", value: statusesOf("ready") }, { op: "notnull", col: "owner_email" }, { op: "eq", col: "email_verified", value: true });
  else if (tab === "rejected") ops.push({ op: "eq", col: "status", value: "rejected" });
  else {
    ops.push({ op: "neq", col: "status", value: "rejected" });
    const statuses = f.groups.flatMap(chipStatuses);
    if (statuses.length) ops.push({ op: "in", col: "status", value: statuses });
  }
  if (!blank(f.q)) ops.push({ op: "ilike", col: "name", value: `%${f.q.trim()}%` });
  if (f.batch === "none") ops.push({ op: "isnull", col: "batch_no" });
  else if (/^\d+$/.test(f.batch)) ops.push({ op: "eq", col: "batch_no", value: Number(f.batch) });
  if (!blank(f.state)) ops.push({ op: "ilike", col: "state", value: `%${f.state.trim()}%` });
  if (!blank(f.city)) ops.push({ op: "ilike", col: "city", value: `%${f.city.trim()}%` });
  if ((VECTORS as readonly string[]).includes(f.vector)) ops.push({ op: "eq", col: "vector", value: f.vector });
  if (f.run) ops.push({ op: "eq", col: "batch_id", value: f.run });
  if (tab === "all" && f.hasEmail) ops.push({ op: "notnull", col: "owner_email" });
  return ops;
}

/** The query methods applyOps uses. The Supabase builder has them and returns itself. */
type Chain = {
  eq(col: string, v: string | number | boolean): Chain; neq(col: string, v: string | number | boolean): Chain; in(col: string, v: string[]): Chain; ilike(col: string, v: string): Chain;
  not(col: string, op: string, v: null): Chain; is(col: string, v: null): Chain;
};
/** Put leadOps filters on a Supabase query (a row query or a count query alike). Typed loosely on purpose: the builder's own generics are too deep to chain through a helper. */
export function applyOps<Q>(query: Q, ops: Op[]): Q {
  const q = ops.reduce((acc, o) => (o.op === "eq" ? acc.eq(o.col, o.value) : o.op === "neq" ? acc.neq(o.col, o.value) : o.op === "in" ? acc.in(o.col, o.value) : o.op === "ilike" ? acc.ilike(o.col, o.value) : o.op === "notnull" ? acc.not(o.col, "is", null) : acc.is(o.col, null)), query as unknown as Chain);
  return q as unknown as Q;
}

/** Same sorts as before: name is A to Z, the others run high to low. */
export const leadOrder = (f: LeadFilters): { col: LeadSort; ascending: boolean } => {
  const col = SORTS.some((s) => s.value === f.sort) ? f.sort : "created_at";
  return { col, ascending: col === "name" };
};

/** True when any filter (not the sort) is set. */
export const hasActiveFilters = (f: LeadFilters): boolean =>
  f.groups.length > 0 || !blank(f.q) || !!f.batch || !blank(f.state) || f.hasEmail || !!f.run || !blank(f.city) || !!f.vector;

export const STATUS_CHIPS = STATUS_GROUPS.map((g) => ({ id: g.id, label: g.label }));

export type Choice = { value: string; label: string };

/**
 * Outreach batch filter: Any batch, then batches newest first with their lead counts, then leads not in a batch yet (if any). The counts come from the tab's own leads,
 * so each number matches the rows you get when you pick it. `keep` is the batch picked now: it stays in the list (with 0 leads) when this tab has none of it.
 */
export function batchOptions(batchNos: number[], unnumbered: number, keep = ""): Choice[] {
  const counts = new Map<number, number>();
  for (const n of batchNos) counts.set(n, (counts.get(n) ?? 0) + 1);
  if (/^\d+$/.test(keep) && !counts.has(Number(keep))) counts.set(Number(keep), 0);
  return [
    { value: "", label: "Any batch" },
    ...[...counts].sort((a, b) => b[0] - a[0]).map(([n, c]) => ({ value: String(n), label: `${batchLabel(n)} (${plural(c, "lead")})` })),
    ...(unnumbered > 0 || keep === "none" ? [{ value: "none", label: `Not in a batch yet (${plural(unnumbered, "lead")})` }] : []),
  ];
}

export type RunRow = { batch_id: string; name: string; city: string | null; state: string | null; created_at: string; scraped: number };

/** Run number per scrape run: oldest is Run 1, empty runs keep their number so it matches the Batches page. Ties go to the smaller id. */
export function runNumbers(runs: RunRow[]): Map<string, number> {
  const sorted = [...runs].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.batch_id.localeCompare(b.batch_id));
  return new Map(sorted.map((r, i) => [r.batch_id, i + 1]));
}

/** "Run 12 (Katy, TX, 26 Nov)"; the stored name when there is no city and state. The id is never shown. */
export const runLabel = (r: Pick<RunRow, "name" | "city" | "state" | "created_at">, n: number): string =>
  `Run ${n} (${r.city && r.state ? `${r.city}, ${r.state}, ${dayMonth(r.created_at)}` : r.name})`;

/** Scrape run filter (More filters): only runs that have leads on this tab (counts from runCounts), newest first, with the lead count. `keep` is the run picked now: it stays (with 0 leads). */
export function runOptions(runs: RunRow[], counts: Map<string, number>, keep = ""): Choice[] {
  const nums = runNumbers(runs);
  const n = (r: RunRow) => counts.get(r.batch_id) ?? 0;
  return [
    { value: "", label: "Any run" },
    ...[...runs].filter((r) => n(r) > 0 || r.batch_id === keep).sort((a, b) => nums.get(b.batch_id)! - nums.get(a.batch_id)!)
      .map((r) => ({ value: r.batch_id, label: `${runLabel(r, nums.get(r.batch_id)!)}, ${plural(n(r), "lead")}` })),
  ];
}

/**
 * Leads per scrape run on a tab. `runs[].scraped` counts every lead in the run, so All leads is that minus the run's rejected leads; Rejected and Ready to draft count their own
 * leads. `rejectedIds` and `readyIds` hold one run id per rejected or ready lead (the page reads them with the same operations as the tab's rows).
 */
export function runCounts(tab: LeadTab, runs: RunRow[], rejectedIds: string[], readyIds: string[]): Map<string, number> {
  const tally = (ids: string[]) => ids.reduce((m, id) => m.set(id, (m.get(id) ?? 0) + 1), new Map<string, number>());
  const rejected = tally(rejectedIds), ready = tally(readyIds);
  return new Map(runs.map((r) => [r.batch_id, tab === "ready" ? ready.get(r.batch_id) ?? 0 : tab === "rejected" ? rejected.get(r.batch_id) ?? 0 : Math.max(0, r.scraped - (rejected.get(r.batch_id) ?? 0))]));
}

/** The sentence at the top of the Leads page; null counts mean the numbers have not loaded yet. */
export function leadsSummary(c: { ready: number | null; all: number | null }): string {
  if (c.ready == null || c.all == null) return "Counting leads.";
  const tail = `out of ${c.all.toLocaleString("en-US")} in all.`;
  return c.ready === 0 ? `No leads are ready to draft yet, ${tail}` : `${plural(c.ready, "lead")} ${c.ready === 1 ? "is" : "are"} ready to draft, ${tail}`;
}

// Lead detail

const NOT_DECIDED = ["scraped", "cleaned", "enriched", "signalled"];

/** What the Why chosen or why not section says: the reason it was chosen, the reason it was not (plain words), or that Select has not looked at it yet. */
export function whyView(l: { status: string; select_reason: string | null; reject_reason: string | null }): { chosen: string | null; notChosen: string | null; pending: string | null } {
  const chosen = blank(l.select_reason) ? null : l.select_reason.trim();
  const notChosen = blank(l.reject_reason) ? null : rejectReason(l.reject_reason);
  const pending = !chosen && !notChosen && NOT_DECIDED.includes(l.status) ? "This lead has not been through the Select step yet." : null;
  return { chosen, notChosen, pending };
}

/** "glowmed.com" from a url (www dropped); the text as given when it is not a url. */
export const hostOf = (url: string): string => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };

/** The one source link to show for a lead: the current signal if it has a url, else the relevant handoff. Never invents a url or a date. */
export function signalSource(s: SignalRecord | null | undefined): { url: string; host: string; date: string | null; text: string } | null {
  for (const e of [s?.current_signal, s?.relevant_handoff]) if (e && !blank(e.url)) return { url: e.url, host: hostOf(e.url), date: blank(e.date) ? null : e.date, text: e.text };
  return null;
}

/** "Conversion recovery" from conversion_recovery; "n/a" when the lead has no angle yet. */
export const vectorWord = (v: string | null | undefined): string => (blank(v) ? "n/a" : humanize(v).replace(/^./, (c) => c.toUpperCase()));

const TOUCHES: Record<number, string> = { 1: "First email", 2: "First follow-up", 3: "Second follow-up" };
export const touchName = (n: number): string => TOUCHES[n] ?? `Email ${n}`;

const OUTCOMES: Record<string, string> = { positive: "positive reply", negative: "negative reply", other: "other reply", opt_out: "opted out" };
export const outcomeWord = (o: string): string => OUTCOMES[o] ?? humanize(o);

// Review page

/** Leads grouped by outreach batch, oldest batch first, leads not in a batch last. Waiting and approved are kept apart; each keeps its input order. */
export function groupByBatch<L extends { batch_no: number | null; approved: boolean }>(leads: L[]): { batchNo: number | null; waiting: L[]; approved: L[] }[] {
  const groups = new Map<number | null, { batchNo: number | null; waiting: L[]; approved: L[] }>();
  for (const l of leads) {
    let g = groups.get(l.batch_no);
    if (!g) groups.set(l.batch_no, g = { batchNo: l.batch_no, waiting: [], approved: [] });
    (l.approved ? g.approved : g.waiting).push(l);
  }
  return [...groups.values()].sort((a, b) => (a.batchNo ?? Infinity) - (b.batchNo ?? Infinity));
}

export const reviewHeading = (batchNo: number | null, toReview: number): string => `${batchHeading(batchNo)} (${toReview} to review)`;
export const approveAllLabel = (n: number, batchNo: number | null): string => `Approve all ${n} in this ${batchNo == null ? "group" : "batch"}`;

export function approveAllConfirm(n: number, batchNo: number | null): string {
  const where = batchNo == null ? `${n === 1 ? "that is" : "that are"} not in a batch yet` : `in ${batchLabel(batchNo)}`;
  return `Approve ${plural(n, "lead")} ${where}? ${n === 1 ? "It becomes" : "They become"} ready for drafting. Nothing is sent.`;
}

/** Skip marks the lead rejected (reason "operator"); the page has no way to undo it, so it asks first. */
export const skipConfirm = (name: string): string => `Skip ${name}? It is marked Not a fit and will not get an email. You cannot undo this here.`;

export function reviewSummary(waiting: number, approved: number): string {
  if (waiting === 0 && approved === 0) return "Nothing to review yet.";
  const w = waiting === 0 ? "Nothing is waiting for approval." : `${plural(waiting, "lead")} ${waiting === 1 ? "is" : "are"} waiting for your approval.`;
  const a = approved === 0 ? "" : ` ${approved === 1 ? "1 approved lead is" : `${plural(approved, "approved lead")} are`} ready to draft.`;
  return w + a;
}
