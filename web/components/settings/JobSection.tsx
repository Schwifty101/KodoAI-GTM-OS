"use client";

import { useState } from "react";
import Link from "next/link";
import { Section } from "@/components/ui/Section";
import { Field } from "@/components/ui/Field";
import { PreviewApply } from "@/components/PreviewApply";
import { JobRuns } from "./JobRuns";
import s from "./settings.module.css";
import { cancelJob, enqueueGuarded, retryJob } from "@/lib/actions";
import { splitArgs } from "@/lib/args";
import { jobDescription, jobName } from "@/lib/jobNames";
import { confirmText, lastRunLine, runInfo, sectionNote } from "@/lib/jobsView";
import { CONFIRM_KINDS, lastRun, type JobRow } from "@/lib/runnow";

type Vals = Record<string, unknown>;
// Button words for the sheet passes. The argv pins the sheet (--sheet-id), so a preview on one sheet never unlocks Apply on another.
const SHEET_LABEL: Record<string, string> = { "import-sheet": "sheet import", "sheet-queue": "queue fill", "sheet-paint": "sheet colours" };

/** The Plan 8 sheet block for one pass: Preview and Apply, the last-run line, and the same disabled reasons as before. */
function SheetPass({ kind, rows, vals }: { kind: string; rows: JobRow[]; vals: Vals }) {
  const sheetId = String(vals.sheet_id ?? "").trim();
  return (
    <>
      <p className={s.note}>Preview runs a dry run on the worker. Apply writes for real, and needs a done preview of the same run from the last 24 hours.</p>
      <PreviewApply kind={kind} argv={sheetId ? ["--sheet-id", sheetId] : []} label={SHEET_LABEL[kind]}
        disabledReason={!sheetId ? "Set the Google Sheet ID (sheet_id) first, under Google Sheet in Settings."
          : kind === "sheet-paint" && vals.sheet_writeback_on !== true ? "Turn on Write status colours back to the sheet (sheet_writeback_on) first, under Google Sheet in Settings." : undefined} />
      <p>Last run: {lastRunLine(lastRun(rows, kind))}</p>
    </>
  );
}

/** The Plan 9 recontact block: the lead count, then Preview and Apply with --limit N, disabled until recontact_on. */
function RecontactPass({ vals }: { vals: Vals }) {
  const [recLimit, setRecLimit] = useState("5");
  const recN = /^[1-9]\d*$/.test(recLimit.trim()) ? recLimit.trim() : "";
  return (
    <>
      <p className={s.note}>Preview is a free dry run (counts, skips, Hunter cost, allowance left). Apply verifies that many emails with Hunter and creates the leads. It needs Recontact on, a Hunter allowance and a done preview of the same lead count from the last 24 hours.</p>
      <Field label="Leads to recontact" hint="Preview and Apply both use this number." error={recLimit.trim() && !recN ? "Enter a whole number, 1 or more." : undefined}>
        <input className={s.smallinput} type="number" min={1} value={recLimit} onChange={(e) => setRecLimit(e.target.value)} />
      </Field>
      <PreviewApply kind="recontact" argv={recN ? ["--limit", recN] : []} label="recontact" cost="0.5 Hunter credit per email"
        disabledReason={vals.recontact_on !== true ? "Turn on Recontact on (recontact_on) first, under Re-approach old contacts in Settings." : !recN ? "Enter how many leads to recontact." : undefined} />
    </>
  );
}

/** One job kind: what it does, how to run it (Preview and Apply, or Run now, or Advanced options), and its last 5 runs. Every enqueue goes through enqueueGuarded, so every guard of lib/actions.ts still holds. */
export function JobSection({ kind, rows, loaded, vals, onChanged }: { kind: string; rows: JobRow[]; loaded: boolean; vals: Vals; onChanged: () => Promise<void> }) {
  const info = runInfo(kind);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [argv, setArgv] = useState("");

  const act = async (fn: () => Promise<void>, done: string) => {
    setBusy(true); setErr(""); setMsg("");
    try { await fn(); setMsg(done); await onChanged(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const run = (args: string[]) => {
    if (!window.confirm(confirmText(kind, args))) return;
    act(async () => { await enqueueGuarded(kind, args); if (args.length) setArgv(""); }, "Queued. The worker picks it up shortly.");
  };

  return (
    <Section title={jobName(kind)} count={sectionNote(rows)}>
      <p>{jobDescription(kind)}</p>
      <p className={`muted ${s.kind}`}>Job kind: <code>{kind}</code></p>
      {info?.where && <p className={s.note}>{info.where.text} <Link href={info.where.href}>{info.where.label}</Link></p>}

      {info?.mode === "run-now" && (
        <div className={s.control}>
          <div className="bar"><button className="primary" disabled={busy} onClick={() => run([])}>Run now</button></div>
          {info.paid && <p className="muted">This job can spend credits. You confirm first.</p>}
        </div>
      )}
      {info?.mode === "args-only" && <p className={s.note}>This job needs arguments, so it runs only from Advanced options below.</p>}
      {info?.mode === "preview-apply" && (kind === "recontact" ? <RecontactPass vals={vals} /> : <SheetPass kind={kind} rows={rows} vals={vals} />)}

      {err && <p className="err" role="alert">{err}</p>}
      {msg && !err && <p className="msg" role="status">{msg}</p>}

      {info?.takesArgs && (
        <details className={s.advanced}>
          <summary>Advanced options</summary>
          <div className={s.advancedbody}>
            <Field label="Arguments" hint={`Typed as on the command line, for example ${info.argsHint}. Put quotes around words that belong together.${CONFIRM_KINDS.includes(kind) ? " Adding --confirm applies for real and needs a done preview of the same arguments." : ""}`}>
              <input placeholder={info.argsHint} value={argv} onChange={(e) => setArgv(e.target.value)} />
            </Field>
            <button className="primary" disabled={busy || !argv.trim()} onClick={() => run(splitArgs(argv))}>Run with these arguments</button>
          </div>
        </details>
      )}

      <div className={s.runs}>
        <h3>Last runs</h3>
        <JobRuns rows={rows} loaded={loaded} busy={busy} onCancel={(id) => act(() => cancelJob(id), "Cancelled.")} onRetry={(id) => act(() => retryJob(id), "Queued again.")} />
      </div>
    </Section>
  );
}
