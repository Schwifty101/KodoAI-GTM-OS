"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRequireSession } from "@/lib/useRequireSession";
import { LEAD_COLUMNS, type Lead } from "@/lib/types";
import { approveLeads, rejectLeads, unapproveLeads } from "@/lib/actions";
import { approveAllConfirm, approveAllLabel, batchHeading, groupByBatch, plural, reviewHeading, reviewSummary, skipConfirm } from "@/lib/leadFilters";
import { PageHeader } from "@/components/ui/PageHeader";
import { Section } from "@/components/ui/Section";
import { EmptyState } from "@/components/ui/EmptyState";
import { ReviewCard } from "@/components/leads/ReviewCard";
import css from "@/components/leads/leads.module.css";

export default function Review() {
  const ready = useRequireSession();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("leads").select(LEAD_COLUMNS).eq("status", "selected").order("signal_led", { ascending: false }).order("created_at");
    if (error) setErr(error.message); else { setErr(""); setLeads((data ?? []) as unknown as Lead[]); setLoaded(true); }
  }, []);
  useEffect(() => { if (ready) load(); }, [ready, load]);
  if (!ready) return null;

  const groups = groupByBatch(leads);
  const waiting = groups.reduce((n, g) => n + g.waiting.length, 0);
  const approved = groups.reduce((n, g) => n + g.approved.length, 0);

  /** Run one write for these leads, then reload. The same three actions as before; busy blocks a second click while one is in flight. */
  async function run(label: string, fn: (ids: string[]) => Promise<void>, target: Lead[]) {
    if (busy) return;
    setBusy(true); setMsg(""); setErr("");
    try { await fn(target.map((l) => l.id)); setMsg(`${label} ${plural(target.length, "lead")}.`); await load(); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  }
  const approveAll = (batchNo: number | null, group: Lead[]) => { if (window.confirm(approveAllConfirm(group.length, batchNo))) run("Approved", approveLeads, group); };
  const skip = (l: Lead) => { if (window.confirm(skipConfirm(l.name))) run("Skipped", rejectLeads, [l]); };
  const card = (l: Lead) => (
    <ReviewCard key={l.id} lead={l} busy={busy} onApprove={() => run("Approved", approveLeads, [l])} onSkip={() => skip(l)} onUnapprove={() => run("Unapproved", unapproveLeads, [l])} />
  );

  return (
    <>
      <PageHeader
        title="Review leads"
        summary={loaded ? reviewSummary(waiting, approved) : "Loading leads."}
        next={approved > 0 ? { href: "/drafts", label: "Write drafts for approved leads" } : undefined}
      />
      <p className="muted">Approve a lead to let the draft step write its first email. Nothing is sent from this page.</p>
      <div role="status">{msg && <p className="msg">{msg}</p>}</div>
      {err && <p className="err" role="alert">{err}</p>}

      {loaded && leads.length === 0 && (
        <EmptyState text="Nothing to review yet. Leads show up here after the Select step chooses them and numbers them into a batch. Autopilot runs that step when it is on, and you can also run it from Batches." />
      )}

      {groups.filter((g) => g.waiting.length > 0).map((g) => (
        <section key={g.batchNo ?? "none"} aria-label={batchHeading(g.batchNo)}>
          <div className={css.groupHead}>
            <h2>{reviewHeading(g.batchNo, g.waiting.length)}</h2>
            <button type="button" className="primary" disabled={busy} onClick={() => approveAll(g.batchNo, g.waiting)}>{approveAllLabel(g.waiting.length, g.batchNo)}</button>
          </div>
          {g.waiting.map(card)}
        </section>
      ))}

      {approved > 0 && (
        <Section title="Approved, ready to be drafted" count={approved}>
          {groups.filter((g) => g.approved.length > 0).map((g) => (
            <div key={g.batchNo ?? "none"}>
              <h3>{batchHeading(g.batchNo)}</h3>
              {g.approved.map(card)}
            </div>
          ))}
        </Section>
      )}
    </>
  );
}
