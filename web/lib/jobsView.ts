// Display logic for the Jobs sections on /settings: pure, no Supabase, no React. Nothing here queues or changes a job; the write guards stay in lib/actions.ts and lib/runnow.ts.
import type { BadgeKind } from "./labels";
import { humanize } from "./labels";
import { JOB_KINDS, jobName } from "./jobNames";
import { CONFIRM_KINDS, baseKind, isConfirmFlag, type JobRow } from "./runnow";

// Status

export const JOB_STATUS_WORDS: Record<string, string> = {
  queued: "Waiting", running: "Running", done: "Done", failed: "Failed", cancelled: "Cancelled", paused_budget: "Paused, over budget",
};

/** Plain word for a job status; "n/a" when empty, the raw value with underscores as spaces when unknown. */
export const jobStatusWord = (status: string | null | undefined): string => (!status ? "n/a" : JOB_STATUS_WORDS[status] ?? humanize(status));

const KINDS: Record<string, BadgeKind> = { queued: "wait", running: "wait", done: "ok", failed: "bad", cancelled: "idle", paused_budget: "warn" };
/** StatusBadge kind of a job status; unknown is idle. */
export const jobStatusKind = (status: string | null | undefined): BadgeKind => (status ? KINDS[status] ?? "idle" : "idle");

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number) => String(n).padStart(2, "0");
/** "28 Nov, 14:05 UTC" from a timestamp; the clock is always UTC, as the old table's slice was. "n/a" when empty or not a date. */
export function whenText(iso: string | null | undefined): string {
  const d = new Date(iso ?? "");
  return !iso || isNaN(d.getTime()) ? "n/a" : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

// Run controls per kind

export type RunMode =
  | "preview-apply" // the guarded dry run then apply (PreviewApply)
  | "run-now" // one button, a confirm dialog, no arguments
  | "args-only" // cannot run without arguments: only the Advanced options box, and a pointer to where it normally runs
  | "elsewhere"; // needs input that only another page collects
export type RunInfo = { mode: RunMode; paid: boolean; takesArgs: boolean; argsHint?: string; where?: { href: string; label: string; text: string } };

const BATCHES = { href: "/batches", label: "Open Batches", text: "Normally run from the Batches page, one scrape run at a time." };
/** How each kind in jobNames.ts is run from Settings. `paid` is from the pass itself (gtm/worker.py kinds, CLAUDE.md): a paid pass says so in its confirm. Args come from gtm/cli.py. */
export const RUN_INFO: Record<string, RunInfo> = {
  walk: { mode: "args-only", paid: true, takesArgs: true, argsHint: "--tiles N", where: { href: "/scrape", label: "Open Scraping", text: "Normally run from the Scraping page with Run N tiles now." } },
  scrape: { mode: "args-only", paid: true, takesArgs: true, argsHint: "--city NAME --state XX", where: { href: "/scrape", label: "Open Scraping", text: "Scrapes one city by hand. The Scraping page runs the next uncovered areas for you." } },
  clean: { mode: "args-only", paid: false, takesArgs: true, argsHint: "--batch ID", where: BATCHES },
  enrich: { mode: "args-only", paid: true, takesArgs: true, argsHint: "--batch ID --limit N", where: BATCHES },
  signals: { mode: "args-only", paid: true, takesArgs: true, argsHint: "--batch ID", where: BATCHES },
  select: { mode: "args-only", paid: true, takesArgs: true, argsHint: "--batch ID", where: BATCHES },
  draft: { mode: "args-only", paid: true, takesArgs: true, argsHint: "--batch-no N", where: { href: "/drafts", label: "Open Drafts", text: "Normally run from the Drafts page with Draft an outreach batch." } },
  followups: { mode: "run-now", paid: true, takesArgs: false },
  redraft: { mode: "elsewhere", paid: true, takesArgs: false, where: { href: "/drafts", label: "Open Drafts", text: "Run from the Drafts page: it needs the batch and your instruction." } },
  "check-drafts": { mode: "run-now", paid: false, takesArgs: false },
  replies: { mode: "run-now", paid: true, takesArgs: false },
  "import-sheet": { mode: "preview-apply", paid: false, takesArgs: true, argsHint: "--tab NAME" },
  "verify-sheet": { mode: "args-only", paid: true, takesArgs: true, argsHint: "--batch ID --limit N", where: { href: "/batches", label: "Open Batches", text: "Normally run from the Batches page, with a preview first." } },
  "sheet-queue": { mode: "preview-apply", paid: false, takesArgs: true, argsHint: "--sheet-id ID" },
  "sheet-paint": { mode: "preview-apply", paid: false, takesArgs: true, argsHint: "--sheet-id ID" },
  recontact: { mode: "preview-apply", paid: true, takesArgs: true, argsHint: "--limit N" },
};
/** Run info of a kind (a `_test` kind counts as its base kind); undefined for an unknown kind. */
export const runInfo = (kind: string): RunInfo | undefined => RUN_INFO[baseKind(kind)];

/** The text of the confirm dialog before a job is queued: the plain name, the arguments, and what it does. Never a price (none is confirmed). */
export function confirmText(kind: string, argv: string[]): string {
  const guarded = CONFIRM_KINDS.includes(baseKind(kind));
  const apply = guarded && argv.some(isConfirmFlag);
  const lines = [`Run "${jobName(kind)}" now?`];
  if (argv.length) lines.push(`Arguments: ${argv.join(" ")}`);
  if (apply) lines.push("This applies for real and needs a done preview of the same arguments.");
  else if (guarded) lines.push("Without --confirm this only previews.");
  if ((!guarded || apply) && runInfo(kind)?.paid) lines.push("It can spend credits. The daily caps still apply.");
  return lines.join("\n");
}

// Runs

const firstLine = (s: unknown): string => String(s ?? "").split("\n").map((l) => l.trim()).find(Boolean) ?? "";
const short = (s: string, max = 100): string => (s.length <= max ? s : `${s.slice(0, max - 3)}...`);
const outputOf = (j: JobRow): string => firstLine((j.result as { output?: unknown } | null)?.output);
const newestFirst = (a: JobRow, b: JobRow) => Date.parse(b.created_at) - Date.parse(a.created_at);

export type JobLine = {
  id: string; status: string; statusWord: string; badge: BadgeKind; when: string; detail: string;
  result: string; resultBad: boolean; canCancel: boolean; canRetry: boolean;
};

/** One row of a runs table. Cancel and Retry are offered exactly as the old Jobs table did: Cancel while queued, Retry when failed or paused for budget. */
export function jobLine(j: JobRow): JobLine {
  const argv = j.payload?.argv ?? [];
  const mode = CONFIRM_KINDS.includes(baseKind(j.kind)) ? (argv.some(isConfirmFlag) ? "Apply" : "Preview") : "";
  const args = argv.filter((a) => !isConfirmFlag(a)).join(" ");
  const err = firstLine(j.error);
  let result: string, resultBad = false;
  switch (j.status) {
    case "queued": result = "Waiting for the worker"; break;
    case "running": result = "Running now"; break;
    case "done": result = outputOf(j) || "Done, no output"; break;
    case "failed": result = err || "Failed, no message"; resultBad = true; break;
    case "paused_budget": result = err || "Paused, over budget"; resultBad = true; break;
    case "cancelled": result = err || "Cancelled"; break;
    default: result = err || "n/a";
  }
  return {
    id: j.id, status: j.status, statusWord: jobStatusWord(j.status), badge: jobStatusKind(j.status), when: whenText(j.created_at),
    detail: [mode, args].filter(Boolean).join(", ") || "no arguments", result: short(result), resultBad,
    canCancel: j.status === "queued", canRetry: j.status === "failed" || j.status === "paused_budget",
  };
}

/** Rows split by kind in jobNames order: newest first, at most `per` each. A kind with no runs is an empty list; a kind outside `kinds` (a `_test` row) is dropped. */
export function groupByKind<T extends JobRow>(jobs: T[], kinds: string[] = JOB_KINDS, per = 5): Record<string, T[]> {
  return Object.fromEntries(kinds.map((k) => [k, jobs.filter((j) => j.kind === k).sort(newestFirst).slice(0, per)]));
}

/** Jobs waiting or running in the rows shown. ponytail: counts the rows loaded (last 5 per kind), not the whole table. */
export const openCount = (byKind: Record<string, JobRow[]>): number =>
  Object.values(byKind).reduce((n, rows) => n + rows.filter((j) => j.status === "queued" || j.status === "running").length, 0);

/** A short note for a section header when its newest run needs a look; nothing when it is fine. */
export function sectionNote(rows: JobRow[]): string | undefined {
  const j = [...rows].sort(newestFirst)[0];
  return !j ? undefined : { queued: "Waiting", running: "Running", failed: "Last run failed", paused_budget: "Paused, over budget" }[j.status];
}

/** The "Last run" sentence of the sheet blocks: status, when, and the first line of the result or error. */
export function lastRunLine(j: JobRow | undefined): string {
  if (!j) return "none yet";
  const extra = j.status === "done" ? outputOf(j) : ["failed", "paused_budget", "cancelled"].includes(j.status) ? firstLine(j.error) : "";
  return [jobStatusWord(j.status), whenText(j.created_at), extra && short(extra)].filter(Boolean).join(", ");
}
