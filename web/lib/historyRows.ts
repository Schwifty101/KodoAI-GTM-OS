// Rows for "Earlier batches (before the OS)" on Metrics: Batch 01 to 03 were mailed from Notion, their history is the contact_history ledger.
// Pure: no supabase import, so scripts/historyrows_unit.mts runs without env. Counts only; a number the ledger does not hold is never made up.
import { batchLabel } from "./dashboard";
import { periodLabel } from "./metricsCharts";

/** The four ledger columns the page needs. No email, name or company is ever read into the browser. */
export type LedgerRow = { source: string; source_ref: string | null; outcome: string; last_sent_on: string | null };

export type EarlierBatch = {
  batchNo: number;
  label: string; // "Batch 01 (Notion)"
  contacted: number; // one ledger row per contact
  noReply: number; // no_reply and auto_reply (out of office is not a real reply)
  replied: number; // replied, negative, opt_out, booked, client: someone wrote back
  bounced: number;
  doNotContact: number;
  other: number; // disqualified, unknown: kept so the columns always add up to contacted
  lastSentOn: string | null; // latest date on file (an upper bound where follow-up dates were not logged)
};

export type EarlierBatches = {
  batches: EarlierBatch[]; // oldest first: history starts at the first campaign
  sheet: number; // sheet contacts: not a batch, their dates are placeholders
  unlabelled: number; // Notion rows whose label has no batch number
};

const NO_REPLY = new Set(["no_reply", "auto_reply"]);
const REPLIED = new Set(["replied", "negative", "opt_out", "booked", "client"]);

/** The batch number in a Notion label ("Batch01", "batch 2 - Sept"); null when there is none. */
const batchNoOf = (ref: string | null): number | null => {
  const n = Number(/batch\s*0*(\d+)/i.exec(ref ?? "")?.[1]);
  return n >= 1 ? n : null;
};

/** Group ledger rows by Notion batch. Sheet rows are counted apart; os rows (already on Metrics from the leads) and any other source are ignored. */
export function earlierBatches(rows: LedgerRow[]): EarlierBatches {
  const byNo = new Map<number, EarlierBatch>();
  let sheet = 0, unlabelled = 0;
  for (const r of rows) {
    if (r.source === "sheet") { sheet++; continue; }
    if (r.source !== "notion") continue;
    const no = batchNoOf(r.source_ref);
    if (no == null) { unlabelled++; continue; }
    const b = byNo.get(no) ?? { batchNo: no, label: `${batchLabel(no)} (Notion)`, contacted: 0, noReply: 0, replied: 0, bounced: 0, doNotContact: 0, other: 0, lastSentOn: null };
    byNo.set(no, b);
    b.contacted++;
    if (NO_REPLY.has(r.outcome)) b.noReply++;
    else if (REPLIED.has(r.outcome)) b.replied++;
    else if (r.outcome === "bounce") b.bounced++;
    else if (r.outcome === "do_not_contact") b.doNotContact++;
    else b.other++;
    if (r.last_sent_on && (b.lastSentOn == null || r.last_sent_on > b.lastSentOn)) b.lastSentOn = r.last_sent_on;
  }
  return { batches: [...byNo.values()].sort((a, b) => a.batchNo - b.batchNo), sheet, unlabelled };
}

/** "19 Oct 2026" from a UTC YYYY-MM-DD; "n/a" when empty. */
export const longDate = (day: string | null): string => (day ? `${periodLabel(day, "day")} ${day.slice(0, 4)}` : "n/a");
