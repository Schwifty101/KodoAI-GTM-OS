// Chart rows and plain text for the Home page. Pure: no supabase import, no clock reads (callers pass `now`), so scripts/homecharts_unit.mts runs without env.
import type { OutreachBatch } from "./batches";
import { STATUS_GROUPS, humanize, statusWord, type BadgeKind } from "./labels";

/** Leads per status, from a list of leads (already filtered for test leads by the caller). */
export function countStatuses(leads: { status: string }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const l of leads) out[l.status] = (out[l.status] ?? 0) + 1;
  return out;
}

const PIPELINE = ["scraped", "cleaned", "enriched", "signalled", "selected", "drafted", "sent", "replied", "booked"];

/** Where the leads are right now: one bar per pipeline stage (a lead counts once, at its current status). The not usable group is counted apart so it does not dwarf the rest. */
export function funnelRows(counts: Record<string, number>): { rows: { name: string; value: number }[]; notUsable: number; total: number } {
  const notUsable = (STATUS_GROUPS.find((g) => g.id === "unusable")?.statuses ?? []).reduce((s, k) => s + (counts[k] ?? 0), 0);
  const rows = PIPELINE.map((k) => ({ name: statusWord(k), value: counts[k] ?? 0 }));
  return { rows, notUsable, total: rows.reduce((s, r) => s + r.value, 0) + notUsable };
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Emails sent per local calendar day, newest first, today included ("Today", "Yesterday", then "Thu 26 Nov"). Days with no sends are 0, so the chart always has `days` rows. */
export function sendsPerDay(sentAt: string[], now: Date, days = 14): { name: string; value: number }[] {
  const rows = Array.from({ length: days }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    return { key: dayKey(d), name: i === 0 ? "Today" : i === 1 ? "Yesterday" : `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`, value: 0 };
  });
  const byKey = new Map(rows.map((r) => [r.key, r]));
  for (const iso of sentAt) {
    const r = byKey.get(dayKey(new Date(iso)));
    if (r) r.value++;
  }
  return rows.map(({ name, value }) => ({ name, value }));
}

/** The three bars of the open batch. A lead's status moves on (drafted, then sent, then replied), so "drafts written" and "first emails sent" count leads that reached that point or went further. */
export function batchBars(b: OutreachBatch | null): { label: string; value: number }[] | null {
  if (!b) return null;
  return [
    { label: "Numbered into the batch", value: b.leads },
    { label: "Drafts written", value: b.drafted + b.sent + b.replied },
    { label: "First emails sent", value: b.sent + b.replied },
  ];
}

/** The autopilot setting as one badge and one plain reason. `state` is autopilot_state: off, running, waiting_approval, "paused: <reason>" or "paused by owner". */
export function autopilotLine(on: boolean, state: string): { kind: BadgeKind; word: string; reason: string } {
  const s = state.trim();
  if (s.startsWith("paused")) return { kind: "warn", word: "Paused", reason: s === "paused by owner" ? "You paused it." : humanize(s.replace(/^paused:?\s*/, "")) };
  if (s === "waiting_approval") return { kind: "wait", word: "Waiting for approval", reason: "It has prepared enough leads. It waits for you to approve them." };
  if (s === "running") return { kind: "ok", word: "On", reason: "Working on the next step to fill the open batch. It never approves or sends." };
  if (s === "off" || s === "") return { kind: "idle", word: "Off", reason: "Press Start on the Batches page to turn it on." };
  return { kind: "wait", word: on ? "On" : "Off", reason: humanize(s) };
}

/** Budget and credit warnings as badges: credit ended and over budget are bad, the rest warn. */
export function homeWarnings(credit: { warn: string | null; ended: boolean } | null, meter: { pct: number | null } | null): { text: string; kind: BadgeKind }[] {
  const out: { text: string; kind: BadgeKind }[] = [];
  if (credit?.warn) out.push({ text: credit.warn, kind: credit.ended ? "bad" : "warn" });
  if (meter?.pct != null && meter.pct >= 100) out.push({ text: `Over the monthly budget (${meter.pct.toFixed(0)}%)`, kind: "bad" });
  return out;
}

/** The label of the big next-action button on the page header. */
export const nextLabel = (a: { text: string; href: string }): string => (a.text === "Nothing waiting" ? "Nothing waiting: look at your leads" : `Next: ${a.text}`);
