"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useRequireSession } from "@/lib/useRequireSession";
import { useSettings } from "@/lib/useSettings";
import { SettingInput } from "@/components/SettingInput";
import { PreviewApply } from "@/components/PreviewApply";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Section } from "@/components/ui/Section";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SETTING_FIELDS } from "@/lib/settings";
import { fetchAll } from "@/lib/fetchAll";
import { jobStatusInfo, shortDateTime } from "@/lib/batches";
import { jobName } from "@/lib/jobNames";
import { lastRun, type JobRow } from "@/lib/runnow";
import { SHEET_KINDS, idReason, isApplyJob, paintReason, pastedFromPreview, sheetArgv, sheetCounts, sheetJobs, sheetNext, sheetSummary, sheetUrl, type SheetRowLite } from "@/lib/sheet";

const SWITCHES = ["sheet_id", "sheet_queue_on", "sheet_queue_size", "sheet_writeback_on"];

export default function Sheet() {
  const ready = useRequireSession();
  const { vals, save, err: setErr0 } = useSettings(ready);
  const [rows, setRows] = useState<SheetRowLite[] | undefined>();
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      const [r, j] = await Promise.all([
        fetchAll<SheetRowLite>((a, b) => supabase.from("sheet_rows").select("queue_state,orphaned,colour_written,last_seen_at").order("id").range(a, b)),
        supabase.from("jobs").select("id,kind,status,payload,result,error,created_at,finished_at").in("kind", SHEET_KINDS).order("created_at", { ascending: false }).limit(50),
      ]);
      if (j.error) throw new Error(j.error.message);
      setErr(""); setRows(r); setJobs((j.data ?? []) as JobRow[]);
    } catch (e) { setErr((e as Error).message); }
  }, []);
  useEffect(() => { if (ready) load(); }, [ready, load]);
  if (!ready) return null;

  const c = rows && sheetCounts(rows);
  const url = sheetUrl(vals);
  const recent = sheetJobs(jobs);
  const queuePreview = lastRun(jobs.filter((j) => j.status === "done" && !isApplyJob(j)), "sheet-queue");
  const pasted = pastedFromPreview((queuePreview?.result as { output?: string } | null)?.output);
  const lastOf = (kind: string) => { const j = lastRun(jobs, kind); return j ? `${shortDateTime(j.created_at)}, ${jobStatusInfo(j.status).word}` : "never"; };
  const on = (k: string, yes: string, no: string) => <StatusBadge kind={vals[k] === true ? "ok" : "idle"}>{vals[k] === true ? yes : no}</StatusBadge>;

  return (
    <>
      <PageHeader title="Google Sheet" summary={sheetSummary(vals, c)} next={sheetNext(vals)} />
      {(err || setErr0) && <p className="err">{err || setErr0}</p>}

      <div id="switches">
        <Section title="Connection and switches" defaultOpen>
          <p>
            <StatusBadge kind={url ? "ok" : "idle"}>{url ? "Sheet connected" : "No sheet"}</StatusBadge>{" "}
            {on("sheet_queue_on", "Daily queue on", "Daily queue off")} {on("sheet_writeback_on", "Colours on", "Colours off")}
          </p>
          {url && <p><a href={url} target="_blank" rel="noreferrer">Open the sheet</a></p>}
          <p>A change is saved when you leave the box. The Hunter allowance for imports is in <Link href="/settings">Settings</Link>.</p>
          <div className="grid">{SETTING_FIELDS.filter((f) => SWITCHES.includes(f.key)).map((f) => <SettingInput key={f.key} f={f} vals={vals} save={save} />)}</div>
        </Section>
      </div>

      <Section title="Import and sync" defaultOpen>
        <p>Import reads the sheet and adds new rows as leads. Run it again later and it also copies changed contact fields from the sheet to the OS. A lead that is already drafted is never changed. Preview shows what would change and writes nothing.</p>
        <PreviewApply kind="import-sheet" argv={sheetArgv(vals)} label="sheet import" jobs={jobs} disabledReason={idReason(vals)} />
        <p className="muted">Last run: {lastOf("import-sheet")}. Rows tracked: {c ? c.tracked : "n/a"}. Rows no longer in the sheet: {c ? c.orphaned : "n/a"}.</p>
      </Section>

      <Section title="Queue tab" count={c ? `${c.waiting} waiting` : undefined} defaultOpen>
        <div className="grid">
          <StatCard label="Waiting for an email" value={c ? c.waiting : "n/a"} hint="On the Queue tab now" />
          <StatCard label="Pasted, not checked yet" value={pasted ?? "n/a"} hint={pasted == null ? "Run Preview to count them" : "From the last Preview"} />
          <StatCard label="Verified" value={c ? c.verified : "n/a"} />
          <StatCard label="Failed" value={c ? c.failed : "n/a"} />
        </div>
        <p>The queue keeps {String(vals.sheet_queue_size)} leads waiting. It tops up only as you paste emails for waiting rows. {vals.sheet_queue_on === true ? "It also runs once a day." : "The daily run is off."} Last run: {lastOf("sheet-queue")}.</p>
        <PreviewApply kind="sheet-queue" argv={sheetArgv(vals)} label="queue fill" jobs={jobs} disabledReason={idReason(vals)} />
      </Section>

      <Section title="Colours" count={c ? `${c.painted} painted` : undefined}>
        <p>Colours the sheet rows by lead status and writes the status column. Preview lists the rows it would paint and writes nothing. Last run: {lastOf("sheet-paint")}.</p>
        <PreviewApply kind="sheet-paint" argv={sheetArgv(vals)} label="sheet colours" jobs={jobs} disabledReason={paintReason(vals)} />
      </Section>

      <Section title="Recent sheet jobs" count={recent.length || undefined}>
        {recent.length === 0 ? <EmptyState text="No sheet jobs yet. Run a Preview above." /> : (
          <table className="table table-cards">
            <thead><tr><th>When</th><th>What</th><th>Result</th></tr></thead>
            <tbody>{recent.slice(0, 10).map((j) => {
              const ji = jobStatusInfo(j.status);
              return (
                <tr key={j.id}>
                  <td data-label="When">{shortDateTime(j.created_at)}</td>
                  <td data-label="What">{jobName(j.kind)} ({isApplyJob(j) ? "apply" : "preview"})</td>
                  <td data-label="Result"><StatusBadge kind={ji.kind}>{ji.word}</StatusBadge>{j.error && <span className="err"> {j.error}</span>}</td>
                </tr>
              );
            })}</tbody>
          </table>
        )}
      </Section>
    </>
  );
}
