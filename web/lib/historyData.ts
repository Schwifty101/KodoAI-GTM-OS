import { supabase } from "./supabase";
import { fetchAll } from "./fetchAll";
import type { LedgerRow } from "./historyRows";

/** The earlier-batch ledger (read only): four columns of every Notion and sheet row of contact_history, in primary-key order so pages never repeat or skip a row. */
export const loadHistoryData = (): Promise<LedgerRow[]> =>
  fetchAll<LedgerRow>((f, t) => supabase.from("contact_history").select("source,source_ref,outcome,last_sent_on").in("source", ["notion", "sheet"]).order("id").range(f, t));
