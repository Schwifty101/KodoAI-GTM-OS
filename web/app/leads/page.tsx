"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { fetchAll } from "@/lib/fetchAll";
import { useRequireSession } from "@/lib/useRequireSession";
import { LEAD_COLUMNS, type Lead } from "@/lib/types";
import {
  LEAD_TABS, NO_FILTERS, applyOps, batchOptions, leadOps, leadOrder, leadsSummary, plural, runCounts, runLabel, runNumbers, runOptions, hasActiveFilters,
  type LeadFilters, type LeadTab, type Op, type RunRow,
} from "@/lib/leadFilters";
import { PageHeader } from "@/components/ui/PageHeader";
import { Tabs } from "@/components/ui/Tabs";
import { EmptyState } from "@/components/ui/EmptyState";
import { Drawer } from "@/components/ui/Drawer";
import { LeadFilterBar } from "@/components/leads/LeadFilterBar";
import { LeadTable } from "@/components/leads/LeadTable";
import { RejectedTable } from "@/components/leads/RejectedTable";
import { LeadDetail } from "@/components/leads/LeadDetail";
import css from "@/components/leads/leads.module.css";

const LIMIT = 300; // rows the table loads, as before
const TAB_LABELS: Record<LeadTab, string> = { ready: "Ready to draft", all: "All leads", rejected: "Rejected" };

export default function Leads() {
  const ready = useRequireSession();
  const [tab, setTab] = useState<LeadTab>("ready");
  const [f, setF] = useState<LeadFilters>(NO_FILTERS);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [counts, setCounts] = useState<Record<LeadTab, number | null>>({ ready: null, all: null, rejected: null }); // under the current filters
  const [totals, setTotals] = useState<{ ready: number | null; all: number | null }>({ ready: null, all: null }); // no filters, for the sentence at the top
  const [batchNos, setBatchNos] = useState<number[]>([]);
  const [unnumbered, setUnnumbered] = useState(0);
  const [runIds, setRunIds] = useState<{ rejected: string[]; ready: string[] } | null>(null); // one scrape run id per rejected lead and per ready lead
  const [runs, setRuns] = useState<RunRow[]>([]);
  const [rounds, setRounds] = useState<Record<string, number>>({});
  const [open, setOpen] = useState<Lead | null>(null);
  const [err, setErr] = useState("");
  const latest = useRef(0);

  const load = useCallback(async () => {
    const mine = ++latest.current;
    const order = leadOrder(f);
    const others = LEAD_TABS.filter((t) => t !== tab); // the rows query counts its own tab; one count-only query per other tab
    const [rows, ...otherCounts] = await Promise.all([
      applyOps(supabase.from("leads").select(LEAD_COLUMNS, { count: "exact" }), leadOps(f, tab)).order(order.col, { ascending: order.ascending, nullsFirst: false }).limit(LIMIT),
      ...others.map((t) => applyOps(supabase.from("leads").select("id", { count: "exact", head: true }), leadOps(f, t))),
    ]);
    if (mine !== latest.current) return; // a newer filter change already started
    if (rows.error) { setErr(rows.error.message); return; }
    setErr(otherCounts.find((c) => c.error)?.error?.message ?? "");
    setLeads((rows.data ?? []) as unknown as Lead[]);
    setCounts({ [tab]: rows.count, ...Object.fromEntries(others.map((t, i) => [t, otherCounts[i].count])) } as Record<LeadTab, number | null>);
    setLoaded(true);
  }, [f, tab]);
  useEffect(() => { if (ready) load(); }, [ready, load]);

  // Read-only lookups for the sentence at the top and the filter lists; they load once.
  useEffect(() => {
    if (!ready) return;
    const total = (ops: Op[]) => applyOps(supabase.from("leads").select("id", { count: "exact", head: true }), ops).then((r) => r.count);
    Promise.all([total(leadOps(NO_FILTERS, "ready")), total(leadOps(NO_FILTERS, "all"))]).then(([r, a]) => setTotals({ ready: r, all: a }));
    // the scrape run counts need a count per run, which a head count cannot give: read the run id of the rejected and of the ready leads (one column), the same way the batch numbers are read
    const runIdsOf = (t: LeadTab) => fetchAll<{ batch_id: string }>((a, b) => applyOps(supabase.from("leads").select("batch_id"), leadOps(NO_FILTERS, t)).order("id").range(a, b)).then((r) => r.map((x) => x.batch_id));
    Promise.all([runIdsOf("rejected"), runIdsOf("ready")]).then(([rejected, readyIds]) => setRunIds({ rejected, ready: readyIds }), (e) => setErr((e as Error).message));
    supabase.from("batch_metrics").select("batch_id,name,city,state,created_at,scraped").then(({ data }) => setRuns((data ?? []) as RunRow[]));
    // round > 1 only; leads.round is added by migration 0018, so until it is applied this read errors and no round shows (LEAD_COLUMNS must stay without it)
    supabase.from("leads").select("id,round").gt("round", 1).limit(1000).then(({ data, error }) => setRounds(error ? {} : Object.fromEntries((data ?? []).map((r) => [r.id, r.round]))));
  }, [ready]);

  // The numbers in the Outreach batch list follow the tab: they count the tab's own leads (no filters), so a number matches the rows you get when you pick it.
  useEffect(() => {
    if (!ready) return;
    let stale = false;
    const base = leadOps(NO_FILTERS, tab);
    applyOps(supabase.from("leads").select("id", { count: "exact", head: true }), [...base, { op: "isnull", col: "batch_no" }]).then((r) => { if (!stale) setUnnumbered(r.count ?? 0); });
    fetchAll<{ batch_no: number }>((a, b) => applyOps(supabase.from("leads").select("batch_no"), [...base, { op: "notnull", col: "batch_no" }]).order("batch_no").order("id").range(a, b))
      .then((r) => { if (!stale) setBatchNos(r.map((x) => x.batch_no)); }, (e) => { if (!stale) setErr((e as Error).message); });
    return () => { stale = true; };
  }, [ready, tab]);

  const batchChoices = useMemo(() => batchOptions(batchNos, unnumbered, f.batch), [batchNos, unnumbered, f.batch]);
  const runChoices = useMemo(() => runOptions(runs, runIds ? runCounts(tab, runs, runIds.rejected, runIds.ready) : new Map(), f.run), [runs, runIds, tab, f.run]);
  const numbers = useMemo(() => runNumbers(runs), [runs]);
  const runName = (l: Lead) => { const r = runs.find((x) => x.batch_id === l.batch_id); return r ? runLabel(r, numbers.get(r.batch_id)!) : l.batches?.name ?? "n/a"; };

  if (!ready) return null;
  const change = (patch: Partial<LeadFilters>) => setF((p) => ({ ...p, ...patch }));
  const clear = () => setF((p) => ({ ...NO_FILTERS, sort: p.sort }));
  const filtered = hasActiveFilters(f);
  const count = counts[tab];

  const empty = tab === "rejected"
    ? <EmptyState text="No rejected leads match these filters." action={filtered ? <button type="button" onClick={clear}>Clear all filters</button> : undefined} />
    : filtered
    ? <EmptyState text={tab === "ready" ? "No ready leads match these filters." : "No leads match these filters."} action={<button type="button" onClick={clear}>Clear all filters</button>} />
    : tab === "ready"
      ? <EmptyState text="No leads are ready to draft yet. A lead gets here once its owner and a verified email are found. Autopilot does this on its own when it is on, and you can run the steps from Batches." action={<Link className="btn" href="/batches">Open Batches</Link>} />
      : <EmptyState text="There are no leads yet. Leads appear after a scrape finds businesses." action={<Link className="btn" href="/scrape">Open Scraping</Link>} />;

  return (
    <>
      <PageHeader title="Leads" summary={leadsSummary({ ready: totals.ready, all: totals.all })} />
      {err && <p className="err" role="alert">{err}</p>}
      <Tabs
        label="Lead lists" value={tab} onChange={(id) => setTab(id as LeadTab)}
        tabs={LEAD_TABS.map((id) => ({ id, label: TAB_LABELS[id], count: counts[id] ?? undefined }))}
      >
        <LeadFilterBar tab={tab} f={f} onChange={change} onClear={clear} batchChoices={batchChoices} runChoices={runChoices} />
        {!loaded ? <p className="muted">Loading leads.</p> : leads.length === 0 ? empty : (
          <>
            <p className={css.hint}>
              {count != null && count > leads.length ? `Showing the first ${plural(leads.length, "lead")} of ${count.toLocaleString("en-US")}. Use the filters to narrow the list. ` : ""}
              Select a business to see its contact details, why it was chosen, and its activity.
            </p>
            {tab === "rejected" ? <RejectedTable leads={leads} onOpen={setOpen} /> : <LeadTable leads={leads} rounds={rounds} onOpen={setOpen} />}
          </>
        )}
      </Tabs>
      <Drawer open={open != null} onClose={() => setOpen(null)} title={open?.name ?? "Lead"}>
        {open && <LeadDetail lead={open} round={rounds[open.id] ?? 1} runName={runName(open)} />}
      </Drawer>
    </>
  );
}
