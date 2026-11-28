"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRequireSession } from "@/lib/useRequireSession";
import { useSettings } from "@/lib/useSettings";
import { AutopilotCard } from "@/components/batches/AutopilotCard";
import { BatchCards } from "@/components/batches/BatchCards";
import { RetryCard } from "@/components/batches/RetryCard";
import { RunList } from "@/components/batches/RunList";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Section } from "@/components/ui/Section";
import type { JobRow } from "@/lib/runnow";
import type { BatchMetrics, SpendRow } from "@/lib/types";
import {
  BATCH_SIZE, batchCards, batchNext, batchState, batchBase, batchesSummary, creditState, isEmptyRun, loadBatchJobs, loadBatchSpend, loadOutreachBatches,
  loadRetryCandidates, retryLater, runOrdinals, runTitle, type BatchCard, type RetryRow,
} from "@/lib/batches";

export default function Batches() {
  const ready = useRequireSession();
  const { vals, reload } = useSettings(ready);
  const defaultVals = useRef(vals); // useSettings starts on the built-in defaults and swaps in a new object once the stored settings arrive
  const [showEmpty, setShowEmpty] = useState(false);
  const [cards, setCards] = useState<BatchCard[]>([]);
  const [runs, setRuns] = useState<BatchMetrics[]>([]);
  const [retry, setRetry] = useState<RetryRow[]>([]);
  const [spend, setSpend] = useState<SpendRow[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [err, setErr] = useState("");
  const [loaded, setLoaded] = useState(false);

  const baseJson = JSON.stringify(vals.batch_base ?? {}); // key effects on the value: useSettings hands out a new object on every reload
  const load = useCallback(async () => {
    try {
      const [bs, o, rt, m, sp, j] = await Promise.all([
        loadBatchSpend(), loadOutreachBatches(batchBase(JSON.parse(baseJson))), loadRetryCandidates(),
        supabase.from("batch_metrics").select("*").order("created_at", { ascending: false }),
        supabase.from("spend_summary").select("*"),
        loadBatchJobs(),
      ]);
      for (const r of [m, sp]) if (r.error) throw new Error(r.error.message);
      setErr(""); setCards(batchCards(o, bs)); setRetry(rt);
      setRuns((m.data ?? []) as unknown as BatchMetrics[]); setSpend((sp.data ?? []) as SpendRow[]); setJobs(j);
    } catch (e) { setErr((e as Error).message); }
    setLoaded(true);
  }, [baseJson]);
  useEffect(() => { if (ready) load(); }, [ready, load]);
  const stepsBusy = jobs.some((j) => j.status === "queued" || j.status === "running");
  const refreshJobs = useCallback(() => loadBatchJobs().then(setJobs, (e) => setErr((e as Error).message)), []);
  useEffect(() => { // a queued or running step: keep the row (and the gate of the next step) current until it ends
    if (!ready || !stepsBusy) return;
    const t = setInterval(refreshJobs, 5000);
    return () => clearInterval(t);
  }, [ready, stepsBusy, refreshJobs]);
  if (!ready) return null;

  const credits = creditState(spend, vals);
  const capsText = credits.map((c) => `${c.provider} ${c.today} of ${c.cap}`).join(", ");
  const named = new Map(retry.map((r) => [r.batch_id, r]));
  // The owner reads "Run 12 (Katy, TX, 26 Nov)", never an id. Numbers come from every run, so hiding empty runs never renumbers the rest.
  const ordinals = runOrdinals(runs);
  const titles = new Map(runs.map((r) => [r.batch_id, runTitle(ordinals.get(r.batch_id) ?? 0, r.name, r.created_at)]));
  const emptyRuns = runs.filter((r) => isEmptyRun(r, jobs)).length;
  const shownRuns = showEmpty ? runs : runs.filter((r) => !isEmptyRun(r, jobs));

  const go = async (batchId: string, n: number) => {
    if (!window.confirm(`This spends Hunter and Prospeo credits on ${n} leads. Continue?`)) return;
    try { await retryLater(batchId); await load(); } catch (e) { setErr((e as Error).message); }
  };

  return (
    <>
      <PageHeader
        title="Batches"
        summary={loaded ? batchesSummary(cards) : "Loading the batches."}
        next={loaded && cards[0] ? batchNext(batchState(cards[0]).state) : undefined}
      />
      {err && <p className="err">{err}</p>}

      <h2>Outreach batches</h2>
      <p>A batch is {BATCH_SIZE} chosen leads, each with a verified owner email. A lead gets its batch number when it is chosen and keeps it. Leads that are scraped but not chosen yet belong to a run, listed under &ldquo;Scrape runs and retries&rdquo;.</p>
      {!loaded ? <p className="muted">Loading&hellip;</p> : cards.length === 0 ? <EmptyState text="No batch has a number yet. A lead gets one when it is chosen." /> : (
        <>
          <BatchCards cards={cards} />
          <p className="muted">Spend is what was recorded against these leads (finding owners, signals, drafts). The scraping cost belongs to each run, under &ldquo;Scrape runs and retries&rdquo;.</p>
        </>
      )}

      <AutopilotCard vals={vals} settingsLoaded={vals !== defaultVals.current} reload={reload} onErr={setErr} />

      <Section title="Scrape runs and retries" count={loaded ? shownRuns.length : undefined}>
        {!loaded ? <p className="muted">Loading&hellip;</p> : (
          <>
            <RunList shown={shownRuns} titles={titles} named={named} jobs={jobs} caps={capsText} emptyRuns={emptyRuns} showEmpty={showEmpty}
              onToggleEmpty={() => setShowEmpty(!showEmpty)} onErr={setErr} onQueued={refreshJobs} />
            <RetryCard retry={retry} titles={titles} credits={credits} jobs={jobs} loaded={loaded} onRetry={go} />
          </>
        )}
      </Section>
    </>
  );
}
