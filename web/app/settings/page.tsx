"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useRequireSession } from "@/lib/useRequireSession";
import type { Job, SpendRow } from "@/lib/types";
import { useSettings } from "@/lib/useSettings";
import { SettingInput } from "@/components/SettingInput";
import { JobSection } from "@/components/settings/JobSection";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Section } from "@/components/ui/Section";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { JOB_KINDS } from "@/lib/jobNames";
import { groupByKind, openCount } from "@/lib/jobsView";
import { SETTING_FIELDS, GROUPS, type SettingField } from "@/lib/settings";
import { GROUP_TEXT, METER, capNote, fieldProblem, groupNote, pageSummary, problemKey, spendText } from "@/lib/settingsView";

export default function Settings() {
  const ready = useRequireSession();
  const { vals, reload, save, err: setErr0 } = useSettings(ready);
  const [spend, setSpend] = useState<SpendRow[]>([]);
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [err, setErr] = useState("");
  const [savedKey, setSavedKey] = useState("");

  const load = useCallback(async () => {
    try {
      // The last 5 runs of every kind, one read each, so a rare kind is never pushed out by a busy one.
      const [sp, ...js] = await Promise.all([
        supabase.from("spend_summary").select("*"),
        ...JOB_KINDS.map((k) => supabase.from("jobs").select("*").eq("kind", k).order("created_at", { ascending: false }).limit(5)),
      ]);
      for (const r of [sp, ...js]) if (r.error) throw new Error(r.error.message);
      setErr("");
      setSpend((sp.data ?? []) as SpendRow[]); setJobs(js.flatMap((r) => (r.data ?? []) as Job[]));
    } catch (e) { setErr((e as Error).message); }
  }, []);
  useEffect(() => { if (ready) load(); }, [ready, load]);
  if (!ready) return null;

  const changed = async () => { await load(); await reload(); };
  const saveAndNote = async (f: SettingField, raw: string | boolean) => {
    await save(f, raw);
    setSavedKey(f.key);
    setTimeout(() => setSavedKey((k) => (k === f.key ? "" : k)), 4000);
  };
  const gemini = vals.allow_paid_gemini === true;
  const byKind = groupByKind(jobs ?? []);
  const banner = err || (setErr0 && !problemKey(setErr0) ? setErr0 : ""); // a validation error shows under its own field

  return (
    <>
      <PageHeader title="Settings" summary={pageSummary(gemini, openCount(byKind))} next={{ href: "#jobs", label: "Run a job" }} />
      {banner && <p className="err" role="alert">{banner}</p>}

      <Card title="Paid Gemini">
        <p><StatusBadge kind={gemini ? "warn" : "ok"}>{gemini ? "Allowed" : "Off"}</StatusBadge></p>
        <p>With paid Gemini off, the steps that use a model (finding news, choosing leads, writing emails, reading replies) switch to Groq once the Google credit ends.</p>
        <p>Owner research in Find owners and emails needs Gemini. With paid Gemini off it stops and pauses its job once the credit ends.</p>
        <p>Replies are read with Gemini Flash-Lite, priced by the two Lite prices under Provider prices. Change paid Gemini under Google credit below.</p>
      </Card>

      <Card title="Spend and daily caps">
        <p>What each provider cost today and this month, against its daily cap. Change a cap under Daily spending caps below.</p>
        <table className="table table-cards">
          <thead><tr><th>Provider</th><th>Today</th><th>Daily cap</th><th>This month</th></tr></thead>
          <tbody>
            {METER.map((m) => {
              const r = spend.find((x) => x.provider === m.provider);
              const today = Number(r?.[m.col === "usd" ? "usd_today" : "units_today"] ?? 0);
              const month = Number(r?.[m.col === "usd" ? "usd_month" : "units_month"] ?? 0);
              const cap = Number(vals[m.capKey]);
              const note = capNote(today, cap);
              return (
                <tr key={m.provider}>
                  <td data-label="Provider">{m.name}</td>
                  <td data-label="Today">{spendText(today, m.col, m.unit)} {note && <StatusBadge kind={note.kind}>{note.word}</StatusBadge>}</td>
                  <td data-label="Daily cap">{spendText(cap, m.col, m.unit)}</td>
                  <td data-label="This month">{spendText(month, m.col, m.unit)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      <h2>Change a setting</h2>
      <p>These are the values the worker uses right now. A value you have never saved shows its built-in default. Each value saves by itself when you leave the box or flip the switch, and the worker sees it within a minute.</p>
      <p className="muted">The scrape settings (schedule, tiles, search terms) are on the <Link href="/scrape">Scraping</Link> page. Sending is switched on and off on the <Link href="/send">Send</Link> page.</p>
      {GROUPS.map(([g]) => (
        <Section key={g} title={GROUP_TEXT[g].title} count={groupNote(g, vals)}>
          <p>{GROUP_TEXT[g].hint}</p>
          <div className="grid">
            {SETTING_FIELDS.filter((f) => f.group === g).map((f) => (
              <SettingInput key={f.key} f={f} vals={vals} save={saveAndNote} error={fieldProblem(f, setErr0)} saved={savedKey === f.key} />
            ))}
          </div>
        </Section>
      ))}

      <h2 id="jobs">Jobs</h2>
      <p>Every job the worker can run, in pipeline order. Open one to run it and to see its last 5 runs. Every run asks you to confirm first.</p>
      <div className="bar"><button onClick={() => load()}>Refresh runs</button></div>
      {JOB_KINDS.map((k) => <JobSection key={k} kind={k} rows={byKind[k]} loaded={jobs !== null} vals={vals} onChanged={changed} />)}
    </>
  );
}
