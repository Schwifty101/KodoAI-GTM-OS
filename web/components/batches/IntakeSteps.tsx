"use client";

import { useState } from "react";
import { PreviewApply } from "@/components/PreviewApply";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { enqueueJobOnce } from "@/lib/actions";
import { jobName } from "@/lib/jobNames";
import { baseKind, stepState, type JobRow } from "@/lib/runnow";
import type { BatchMetrics } from "@/lib/types";
import { BATCH_SIZE, INTAKE_ORDER, SHEET_ORDER, STEP_INPUT, countByStatus, doneJobs, isSheetBatch, jobStatusInfo, stepOpen } from "@/lib/batches";
import css from "./batches.module.css";

/** Confirm texts per step: each names the run and the lead count; none states a price that is not confirmed (docs/spikes/owner_routes.md). */
const STEP_TEXT: Record<string, (label: string, n: number, caps: string) => string> = {
  clean: (l, n) => `Clean ${l}: ${n} scraped leads. Continue?`,
  enrich: (l, n, caps) => `Enrich ${l}: ${n} cleaned leads. Hunter and Prospeo charge 1 credit per email found (no price per lead is confirmed, see docs/spikes/owner_routes.md); the research finder also spends Serper searches and Gemini tokens. Credits used today: ${caps}. The daily caps stop the run. Type ${n} to confirm.`,
  signals: (l, n) => `Signals for ${l}: ${n} enriched leads. This spends Gemini and page-fetch budget within the daily caps. Continue?`,
  select: (l, n) => `Select for ${l}: ${n} signalled leads. This calls Gemini for each chosen lead and numbers the chosen leads into the open batch of ${BATCH_SIZE}. Continue?`,
};

/** stepState's reason ("clean not done") in plain words. */
const waiting = (why?: string) => { const m = /^(\S+) not done$/.exec(why ?? ""); return m ? `Do "${jobName(m[1])}" first.` : why ?? ""; };

/**
 * The pipeline steps of one intake run, one row per step. A step is greyed until the previous one has a done job for this run (the reason is written beside it);
 * every click re-counts the leads it will touch. `label` is the run's title ("Run 12 (Katy, TX, 26 Nov)"), used in the confirm texts and errors.
 */
export function IntakeSteps({ run, label, jobs, caps, onErr, onQueued }: {
  run: BatchMetrics; label: string; jobs: JobRow[]; caps: string; onErr: (m: string) => void; onQueued: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const sheet = isSheetBatch(run.name);
  const order = sheet ? SHEET_ORDER : INTAKE_ORDER;
  // The walk cleans its own leads inside the walk job, so a scrape run has no `clean` job: leads past clean (cleaned or enriched > 0) count as clean done.
  const cleanSeen: JobRow[] = run.cleaned > 0 || run.enriched > 0
    ? [{ id: `clean-seen-${run.batch_id}`, kind: "clean", status: "done", payload: { argv: ["--batch", run.batch_id] }, result: null, error: null, created_at: run.created_at, finished_at: run.created_at }]
    : [];
  const done = [...doneJobs(jobs), ...cleanSeen];
  const click = async (step: string) => {
    setBusy(true); onErr("");
    try {
      const n = await countByStatus(run.batch_id, STEP_INPUT[step]);
      if (n === 0) throw new Error(`${label} has no ${STEP_INPUT[step]} leads for ${step}`);
      if (step === "enrich") { // no dry run exists: the owner types the lead count
        const typed = window.prompt(STEP_TEXT[step](label, n, caps));
        if (typed === null) return;
        if (typed.trim() !== String(n)) throw new Error("the typed count did not match: nothing queued");
      } else if (!window.confirm(STEP_TEXT[step](label, n, caps))) return;
      await enqueueJobOnce(step, ["--batch", run.batch_id]);
      onQueued();
    } catch (e) { onErr((e as Error).message); } finally { setBusy(false); }
  };
  const last = (step: string) => jobs.find((j) => baseKind(j.kind) === step && (j.payload?.argv ?? []).includes(run.batch_id)); // jobs are newest first
  const row = (step: string) => {
    const st = stepState(order, step, done, run.batch_id, sheet);
    const open = stepOpen(jobs, step, run.batch_id), j = last(step), ji = j && jobStatusInfo(j.status);
    return (
      <li key={step} className={css.step}>
        <span title={st.enabled ? undefined : st.why}><button disabled={busy || open || !st.enabled} onClick={() => click(step)}>{jobName(step)}</button></span>
        {ji && <StatusBadge kind={ji.kind}>{ji.word}</StatusBadge>}
        {!st.enabled && <span className="muted">{waiting(st.why)}</span>}
        {j?.status === "failed" && j.error && <span className="err">{j.error}</span>}
      </li>
    );
  };
  const vs = sheet ? stepState(order, "verify-sheet", done, run.batch_id, true) : undefined;
  return (
    <ul className={css.steps}>
      {row("clean")}
      {vs && <li className={css.wide}><PreviewApply kind="verify-sheet" argv={["--batch", run.batch_id]} label="sheet email check" cost="0.5 Hunter credit per email" disabledReason={vs.enabled ? undefined : waiting(vs.why)} jobs={jobs} /></li>}
      {row("enrich")}{row("signals")}{row("select")}
    </ul>
  );
}
