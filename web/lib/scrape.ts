import { supabase } from "./supabase";
import { fetchAll } from "./fetchAll";
import type { Coverage, Job } from "./types";

export const loadCoverage = () =>
  fetchAll<Coverage>((a, b) => supabase.from("coverage").select("*").order("seq").range(a, b));

export type MetroRow = {
  metro_rank: number; metro: string; state: string; total: number; pending: number; running: number; done: number; failed: number;
  places: number; newLeads: number; saturated: number; lastScraped: string | null;
};

export function summarizeMetros(rows: Coverage[]): MetroRow[] {
  const m = new Map<string, MetroRow>();
  for (const r of rows) {
    const k = `${r.metro_rank}|${r.metro}|${r.state}`;
    const x = m.get(k) ?? { metro_rank: r.metro_rank, metro: r.metro, state: r.state, total: 0, pending: 0, running: 0, done: 0, failed: 0, places: 0, newLeads: 0, saturated: 0, lastScraped: null };
    x.total++; x[r.status]++;
    x.places += r.places_found ?? 0; x.newLeads += r.new_leads ?? 0; if (r.saturated) x.saturated++;
    if (r.scraped_at && (!x.lastScraped || r.scraped_at > x.lastScraped)) x.lastScraped = r.scraped_at;
    m.set(k, x);
  }
  return [...m.values()].sort((a, b) => a.metro_rank - b.metro_rank);
}

// a metro (it can span states) is finished when every tile of every state row is done
export function finishedMetros(rows: MetroRow[]): number {
  const m = new Map<string, boolean>();
  for (const r of rows) { const k = `${r.metro_rank}|${r.metro}`; m.set(k, (m.get(k) ?? true) && r.done === r.total); }
  return [...m.values()].filter(Boolean).length;
}

export const walkJobOpen = (jobs: Job[]) => jobs.some((j) => j.kind === "walk" && ["queued", "running", "paused_budget"].includes(j.status));

export function runTilesArgv(n: number): string[] {
  if (!Number.isInteger(n) || n < 1 || n > 20) throw new Error("tiles must be a whole number from 1 to 20");
  return ["--tiles", String(n)];
}

// Plain-language display helpers (presentation only: nothing below reads or writes the database).

/** 1200 as "1,200". */
export const num = (n: number) => n.toLocaleString("en-US");

export type CoverageTotals = {
  total: number; pending: number; running: number; done: number; failed: number; places: number; newLeads: number; saturated: number; metrosFinished: number; metrosTotal: number;
};

/** Counts for the top of the Coverage section. A metro that spans two states is counted once. */
export function coverageTotals(rows: Coverage[]): CoverageTotals {
  const count = (s: Coverage["status"]) => rows.filter((r) => r.status === s).length;
  const metros = summarizeMetros(rows);
  return {
    total: rows.length, pending: count("pending"), running: count("running"), done: count("done"), failed: count("failed"),
    places: rows.reduce((s, r) => s + (r.places_found ?? 0), 0), newLeads: rows.reduce((s, r) => s + (r.new_leads ?? 0), 0), saturated: rows.filter((r) => r.saturated).length,
    metrosFinished: finishedMetros(metros), metrosTotal: new Set(metros.map((m) => `${m.metro_rank}|${m.metro}`)).size,
  };
}

export type StateRow = Omit<MetroRow, "metro_rank" | "metro"> & { metros: MetroRow[] };

/** One row per state (alphabetical by code) with its metros inside; every count is over all of the state's tiles. */
export function summarizeStates(rows: Coverage[]): StateRow[] {
  const byState = new Map<string, MetroRow[]>();
  for (const m of summarizeMetros(rows)) byState.set(m.state, [...(byState.get(m.state) ?? []), m]);
  const sum = (ms: MetroRow[], f: (m: MetroRow) => number) => ms.reduce((s, m) => s + f(m), 0);
  return [...byState].sort(([a], [b]) => a.localeCompare(b)).map(([state, metros]) => ({
    state, metros, total: sum(metros, (m) => m.total), pending: sum(metros, (m) => m.pending), running: sum(metros, (m) => m.running), done: sum(metros, (m) => m.done),
    failed: sum(metros, (m) => m.failed), places: sum(metros, (m) => m.places), newLeads: sum(metros, (m) => m.newLeads), saturated: sum(metros, (m) => m.saturated),
    lastScraped: metros.reduce<string | null>((l, m) => (m.lastScraped && (!l || m.lastScraped > l) ? m.lastScraped : l), null),
  }));
}

export type StateView = { row: StateRow; metros: { metro: MetroRow; tiles: Coverage[] }[] };

/**
 * The Coverage list for a search box: states with the metros and tiles that match. A match on the metro name or state code lists all of that metro's tiles;
 * a match on a tile name lists only the matching tiles. Each `row` still counts every tile of its state, so progress never changes while you type. Empty search = everything.
 */
export function searchCoverage(rows: Coverage[], q: string): StateView[] {
  const needle = q.trim().toLowerCase();
  const tilesOf = new Map<string, Coverage[]>();
  for (const r of rows) { const k = `${r.metro_rank}|${r.metro}|${r.state}`; tilesOf.set(k, [...(tilesOf.get(k) ?? []), r]); }
  return summarizeStates(rows).flatMap((row) => {
    const metros = row.metros.flatMap((metro) => {
      const all = tilesOf.get(`${metro.metro_rank}|${metro.metro}|${metro.state}`) ?? [];
      if (!needle || `${metro.metro} ${metro.state}`.toLowerCase().includes(needle)) return [{ metro, tiles: all }];
      const hit = all.filter((t) => t.tile.toLowerCase().includes(needle));
      return hit.length ? [{ metro, tiles: hit }] : [];
    });
    return metros.length ? [{ row, metros }] : [];
  });
}

/** Plain word and badge kind (see StatusBadge) for a coverage tile status. */
export function tileStatus(status: Coverage["status"]): { word: string; kind: "ok" | "bad" | "wait" | "idle" } {
  const known = { pending: { word: "Not scraped yet", kind: "idle" }, running: { word: "Running now", kind: "wait" }, done: { word: "Done", kind: "ok" }, failed: { word: "Failed", kind: "bad" } } as const;
  return known[status] ?? { word: String(status).replace(/_/g, " "), kind: "idle" };
}

/** The page header sentence. */
export function scrapeSummary(t: CoverageTotals): string {
  if (t.total === 0) return "No map areas are loaded yet. Run seed-coverage in the terminal first.";
  const failed = t.failed === 0 ? "None failed." : `${t.failed} failed and ${t.failed === 1 ? "needs" : "need"} a retry.`;
  return `${num(t.done)} of ${num(t.total)} map areas are scraped. ${failed}`;
}

/** The page header's next action: failed tiles first, then more tiles to scrape. */
export function scrapeNext(t: CoverageTotals): { href: string; label: string } | undefined {
  if (t.failed > 0) return { href: "#needs-attention", label: "See the failed tiles" };
  if (t.pending > 0) return { href: "#run-now", label: "Scrape more tiles" };
  return undefined;
}

/** What `n` tiles cost: about $0.10 to $0.20 each, at most $0.40 (the numbers the page already quoted from docs/spikes/tile_tuning.md). Whole cents, so no float error. */
export function tileCostNote(n: number): string {
  const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  return `${usd(10 * n)} to ${usd(20 * n)} (at most ${usd(40 * n)})`;
}

/** "3 tiles" from a walk job's argv; anything else stays as written. */
export function walkArgvWords(argv: string[]): string {
  const i = argv.indexOf("--tiles");
  if (i >= 0 && argv.length === 2) return `${argv[i + 1]} ${argv[i + 1] === "1" ? "tile" : "tiles"}`;
  return argv.join(" ") || "n/a";
}
