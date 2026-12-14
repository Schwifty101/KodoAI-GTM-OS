// Pure logic for the /sheet page: no Supabase, no React. The run buttons themselves are PreviewApply and lib/actions.ts (no second path).
import { baseKind, isConfirmFlag, type JobRow } from "./runnow";

/** Job kinds shown under Recent sheet jobs. */
export const SHEET_KINDS = ["import-sheet", "verify-sheet", "sheet-queue", "sheet-paint"];

const idOf = (vals: Record<string, unknown>) => String(vals.sheet_id ?? "").trim();

/** Same argv as the Settings Sheet block, so a preview made on one page unlocks Apply on the other. Empty until sheet_id is set. */
export const sheetArgv = (vals: Record<string, unknown>): string[] => (idOf(vals) ? ["--sheet-id", idOf(vals)] : []);

export const sheetUrl = (vals: Record<string, unknown>): string => (idOf(vals) ? `https://docs.google.com/spreadsheets/d/${encodeURIComponent(idOf(vals))}` : "");

export const NO_SHEET = "Set the Google Sheet ID first, in the switches above.";
export const idReason = (vals: Record<string, unknown>) => (idOf(vals) ? undefined : NO_SHEET);
export const paintReason = (vals: Record<string, unknown>) =>
  idReason(vals) ?? (vals.sheet_writeback_on !== true ? "Turn on Write status colours back to the sheet first, in the switches above." : undefined);

/** True for a job that carries --confirm (an apply). */
export const isApplyJob = (j: JobRow) => (j.payload?.argv ?? []).some(isConfirmFlag);

export type SheetRowLite = { queue_state: string | null; orphaned: boolean; colour_written: string | null; last_seen_at: string | null };
export type SheetCounts = { tracked: number; waiting: number; verified: number; failed: number; orphaned: number; painted: number; lastSeen: string | null };

/** Counts over the tracked sheet rows (table sheet_rows). */
export function sheetCounts(rows: SheetRowLite[]): SheetCounts {
  const c: SheetCounts = { tracked: rows.length, waiting: 0, verified: 0, failed: 0, orphaned: 0, painted: 0, lastSeen: null };
  for (const r of rows) {
    if (r.queue_state === "waiting") c.waiting++; else if (r.queue_state === "verified") c.verified++; else if (r.queue_state === "failed") c.failed++;
    if (r.orphaned) c.orphaned++;
    if (r.colour_written) c.painted++;
    if (r.last_seen_at && (!c.lastSeen || Date.parse(r.last_seen_at) > Date.parse(c.lastSeen))) c.lastSeen = r.last_seen_at;
  }
  return c;
}

/** Emails the owner has pasted but the worker has not checked yet. Only a queue preview knows: they sit in the sheet, not the database. Null when the output has no such line. */
export function pastedFromPreview(output: string | null | undefined): number | null {
  const m = /verify (\d+) pasted/.exec(output ?? "");
  return m ? Number(m[1]) : null;
}

export const sheetJobs = (jobs: JobRow[]) => jobs.filter((j) => SHEET_KINDS.includes(baseKind(j.kind)));

/** The one sentence under the page title. */
export function sheetSummary(vals: Record<string, unknown>, c: SheetCounts | undefined): string {
  if (!idOf(vals)) return "No Google Sheet is connected yet.";
  if (!c) return "Loading the sheet status.";
  return `The sheet is connected. ${c.tracked} rows tracked, ${c.waiting} waiting on the Queue tab.`;
}

/** What to do next, or undefined when nothing is needed. */
export const sheetNext = (vals: Record<string, unknown>): { href: string; label: string } | undefined =>
  idOf(vals) ? undefined : { href: "#switches", label: "Set the sheet ID" };
