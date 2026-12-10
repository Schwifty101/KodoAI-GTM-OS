// Pure presentation logic for the Drafts, Send and Outreach pages: outreach batch numbers (leads.batch_no), counts and plain sentences. No supabase import.

const pad = (n: number) => String(n).padStart(2, "0");

/** "Batch 03", or "Not in a batch yet" for a lead that has no outreach batch number. */
export const batchLabel = (no: number | null | undefined): string => (no == null ? "Not in a batch yet" : `Batch ${pad(no)}`);

/** Stable string for a batch number (state, React keys): "3", or "none" for no batch. */
export const batchKey = (no: number | null | undefined): string => (no == null ? "none" : String(no));

export const sameBatch = (a: number | null | undefined, b: number | null | undefined): boolean => (a ?? null) === (b ?? null);

/** The distinct batch numbers, newest (highest) first, with "no batch" (null) last. */
export function sortedBatchNos(nos: (number | null | undefined)[]): (number | null)[] {
  const nums = [...new Set(nos.filter((n): n is number => n != null))].sort((a, b) => b - a);
  return nos.some((n) => n == null) ? [...nums, null] : nums;
}

/** The batch to open first: the newest one with something ready, else the newest one. "" when there are no batches. */
export function defaultBatchKey(nos: (number | null)[], ready: (no: number | null) => number): string {
  const pick = nos.find((n) => ready(n) > 0) ?? nos[0];
  return pick === undefined ? "" : batchKey(pick);
}

export type DraftCounts = { total: number; ready: number; held: number; checking: number; approved: number };

/** Drafts by what the owner must do: ready (drafted) to review, held, checking (edited, waiting for the check), approved (approved or already claimed by the sender). */
export function draftCounts(touches: { status: string }[]): DraftCounts {
  const n = (...s: string[]) => touches.filter((t) => s.includes(t.status)).length;
  return { total: touches.length, ready: n("drafted"), held: n("held"), checking: n("edited"), approved: n("approved", "scheduled", "sending") };
}

/** "1 draft", "2 drafts"; pass the plural for an irregular word ("reply", "replies"). */
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** "5 ready to review, 2 held": parts with a zero are left out; `empty` when every part is zero. */
export function countsLine(parts: [number, string][], empty: string): string {
  const shown = parts.filter(([n]) => n > 0).map(([n, label]) => `${n} ${label}`);
  return shown.length ? shown.join(", ") : empty;
}

const REDRAFTABLE = ["drafted", "held", "edited"]; // gtm/redraft.py REDRAFTABLE: approved and later are left alone

/**
 * What Reset would touch. The redraft job runs per intake batch (leads.batch_id), not per outreach batch, so it also reaches unapproved
 * drafts of the same intake batch that sit in other outreach batches (`elsewhere`). intakeIds is every intake batch that has an unapproved draft in this batch.
 */
export function redraftScope(
  touches: { status: string; leads: { batch_no: number | null; batch_id: string | null } }[], batchNo: number | null,
): { intakeIds: string[]; inBatch: number; elsewhere: number } {
  const open = touches.filter((t) => REDRAFTABLE.includes(t.status));
  const here = open.filter((t) => sameBatch(t.leads.batch_no, batchNo));
  const intakeIds = [...new Set(here.map((t) => t.leads.batch_id).filter((id): id is string => id != null))];
  const elsewhere = open.filter((t) => !sameBatch(t.leads.batch_no, batchNo) && t.leads.batch_id != null && intakeIds.includes(t.leads.batch_id)).length;
  return { intakeIds, inBatch: here.length, elsewhere };
}

/** Send page sub-groups for one batch: will send (approved, scheduled), waiting for approval (drafted, held, edited), sent today, stuck (sending). `today` is a UTC date, like sent_at. */
export function sendGroups<T extends { status: string; sent_at: string | null }>(touches: T[], today: string) {
  const by = (...s: string[]) => touches.filter((t) => s.includes(t.status));
  return {
    approved: by("approved", "scheduled"),
    waiting: by("drafted", "held", "edited"),
    sentToday: by("sent").filter((t) => (t.sent_at ?? "").slice(0, 10) === today),
    stuck: by("sending"),
  };
}

/** The one sending banner: kind for StatusBadge and its words. A paused mailbox wins over the on/off switch. */
export function sendingBanner(a: { on: boolean; paused: boolean; sentToday: number; allowance: number | null }): { kind: "ok" | "bad" | "idle"; text: string } {
  if (a.paused) return { kind: "bad", text: "Mailbox paused, nothing will send" };
  if (!a.on) return { kind: "idle", text: "Sending is OFF" };
  return { kind: "ok", text: a.allowance == null ? `Sending is ON, ${a.sentToday} sent today` : `Sending is ON, ${a.sentToday} of ${a.allowance} today` };
}

/** Plain sentences for the 7-day send and bounce counts. */
export function bounceLine(bounced: number, sent: number): string {
  if (sent === 0) return "No emails went out in the last 7 days.";
  const out = `${sent} email${sent === 1 ? "" : "s"} went out in the last 7 days.`;
  return bounced === 0 ? `${out} None bounced.` : `${out} ${bounced} bounced (${Math.round((100 * bounced) / sent)}%).`;
}

/** The same for first emails (Touch 1) only: the rate the auto-pause judges. */
export function firstBounceLine(bounced: number, sent: number): string {
  if (sent === 0) return "First emails: none went out.";
  return `First emails: ${sent} went out, ${bounced === 0 ? "none bounced" : `${bounced} bounced (${Math.round((100 * bounced) / sent)}%)`}.`;
}
