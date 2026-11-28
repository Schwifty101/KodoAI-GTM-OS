"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useRequireSession } from "@/lib/useRequireSession";
import { approveTouches, checkDrafts, draftBatch, redraftBatch, saveDraftEdit } from "@/lib/actions";
import { fetchAll } from "@/lib/fetchAll";
import { batchKey, batchLabel, countsLine, defaultBatchKey, draftCounts, plural, redraftScope, sameBatch, sortedBatchNos } from "@/lib/batchGroups";
import { humanize, rejectReason } from "@/lib/labels";
import type { Touch } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { Section } from "@/components/ui/Section";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DraftCard, DraftEditor, DraftText } from "@/components/messages/Draft";
import { laneWord, touchBadge, vectorWord } from "@/components/messages/words";
import m from "@/components/messages/messages.module.css";
import s from "./page.module.css";

const SAMPLE = 10;
// Drafts still to review or send. Sent drafts live on the Send page, cancelled ones are gone.
const OPEN = ["drafted", "held", "edited", "approved", "scheduled", "sending"];
// enqueueJobOnce refuses a second identical open job with "an identical job is already open".
const queued = (e: Error): never => { throw new Error(e.message.includes("already open") ? "already queued" : e.message); };
type DraftTouch = Touch & { leads: { name: string; owner_name: string | null; owner_email: string | null; vector: string | null; signal_led: boolean; batch_id: string | null; batch_no: number | null } };
type Skipped = { id: string; name: string; reject_reason: string; batch_no: number | null };
const COLS = "id,lead_id,touch_no,status,subject,body,objective,problems,leads!inner(name,owner_name,owner_email,vector,signal_led,batch_id,batch_no)";

const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export default function Drafts() {
  const ready = useRequireSession();
  const [touches, setTouches] = useState<DraftTouch[]>([]);
  const [skipped, setSkipped] = useState<Skipped[]>([]);
  const [redraftIds, setRedraftIds] = useState<string[]>([]); // intake batch ids with a redraft job open
  const [instructions, setInstructions] = useState<Record<string, string>>({}); // intake batch id to its last regenerate instruction
  const [loaded, setLoaded] = useState(false);
  const [sel, setSel] = useState(""); // chosen batch key; "" means the default
  const [sample, setSample] = useState<string[]>([]);
  const [pos, setPos] = useState(0);
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<string | null>(null);
  const [subj, setSubj] = useState("");
  const [body, setBody] = useState("");
  const [instr, setInstr] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [toDraft, setToDraft] = useState<[number, number][]>([]); // [outreach batch_no, approved leads still undrafted]
  const rows = useRef<DraftTouch[]>([]); // latest load, read when the sample is drawn

  const loadToDraft = useCallback(async () => {
    try {
      const r = await fetchAll<{ batch_no: number }>((a, b) =>
        supabase.from("leads").select("batch_no").eq("status", "selected").eq("approved", true).not("batch_no", "is", null).order("id").range(a, b));
      const c = new Map<number, number>();
      r.forEach((x) => c.set(x.batch_no, (c.get(x.batch_no) ?? 0) + 1));
      setToDraft([...c].sort((a, b) => a[0] - b[0]));
    } catch (e) { setErr((e as Error).message); }
  }, []);
  useEffect(() => { if (ready) loadToDraft(); }, [ready, loadToDraft]);

  // Every unsent Touch 1 draft, all batches at once; the picker and the cards group them by leads.batch_no.
  const load = useCallback(async () => {
    try {
      const [t, sk, j, b] = await Promise.all([
        fetchAll<DraftTouch>((a, z) => supabase.from("touches").select(COLS).eq("touch_no", 1).in("status", OPEN).order("id").range(a, z) as unknown as PromiseLike<{ data: DraftTouch[] | null; error: { message: string } | null }>),
        fetchAll<Skipped>((a, z) => supabase.from("leads").select("id,name,reject_reason,batch_no").eq("status", "selected").not("reject_reason", "is", null).order("id").range(a, z)),
        supabase.from("jobs").select("payload").eq("kind", "redraft").in("status", ["queued", "running"]),
        supabase.from("batches").select("id,draft_instruction"),
      ]);
      if (j.error || b.error) throw new Error((j.error ?? b.error)!.message);
      rows.current = t;
      setErr(""); setTouches(t); setSkipped(sk);
      setRedraftIds((j.data ?? []).map((r) => (r.payload?.argv ?? [])[1]).filter(Boolean));
      setInstructions(Object.fromEntries((b.data ?? []).filter((r) => r.draft_instruction).map((r) => [r.id, r.draft_instruction as string])));
      setLoaded(true);
    } catch (e) { setErr((e as Error).message); }
  }, []);
  useEffect(() => { if (ready) load(); }, [ready, load]);

  const nos = sortedBatchNos([...touches.map((t) => t.leads.batch_no), ...skipped.map((l) => l.batch_no)]);
  const inBatch = (no: number | null) => touches.filter((t) => sameBatch(t.leads.batch_no, no));
  const key = nos.some((n) => batchKey(n) === sel) ? sel : defaultBatchKey(nos, (n) => draftCounts(inBatch(n)).ready);
  const selNo = nos.find((n) => batchKey(n) === key); // undefined while there is no batch
  const mine = selNo === undefined ? [] : inBatch(selNo);
  const scope = redraftScope(touches, selNo ?? null);
  const redrafting = redraftIds.some((id) => scope.intakeIds.includes(id));
  const checking = touches.some((t) => t.status === "edited");

  // Keep the first default: approving the last ready draft must not jump the page to another batch.
  useEffect(() => { if (loaded && !sel && key) setSel(key); }, [loaded, sel, key]);

  // New batch: reshuffle the sample once. Later reloads keep it, so an edited draft stays in the sample.
  useEffect(() => {
    if (!loaded) return;
    setSample(shuffle(rows.current.filter((t) => batchKey(t.leads.batch_no) === key && t.status === "drafted").map((t) => t.id)).slice(0, SAMPLE));
    setPos(0); setFlagged(new Set()); setEditing(null); setMsg("");
  }, [key, loaded]);

  useEffect(() => { if (checking || redrafting) { const i = setInterval(load, 4000); return () => clearInterval(i); } }, [checking, redrafting, load]);
  if (!ready) return null;

  const all = draftCounts(touches);
  const here = draftCounts(mine);
  const readyIds = mine.filter((t) => t.status === "drafted" && !flagged.has(t.id)).map((t) => t.id);
  const held = mine.filter((t) => t.status === "held");
  const skippedHere = skipped.filter((l) => sameBatch(l.batch_no, selNo));
  const cur = touches.find((t) => t.id === sample[pos]);
  const lastInstr = [...new Set(mine.map((t) => t.leads.batch_id).filter((id): id is string => !!id).map((id) => instructions[id]).filter(Boolean))].join("; ");
  const toDraftTotal = toDraft.reduce((n, [, c]) => n + c, 0);

  const summary = !loaded ? "Loading drafts."
    : !all.total ? "There are no drafts to review yet."
    : all.ready ? `${plural(all.ready, "draft")} ready to review. Pick a batch to read them.`
    : `No drafts need review. ${countsLine([[all.held, "held"], [all.checking, "being checked"], [all.approved, "approved"]], "Nothing else is waiting")}.`;
  const next = loaded && !all.total && !toDraft.length ? { href: "/review", label: "Next: approve leads on Review" }
    : loaded && all.total && !all.ready && all.approved ? { href: "/send", label: "Next: send the approved emails" } : undefined;

  async function act(fn: () => Promise<unknown>, ok: string) {
    setMsg(""); setErr("");
    try { await fn(); setMsg(ok); await load(); } catch (e) { setErr((e as Error).message); }
  }
  const draftNow = (no: number, n: number) => {
    if (!window.confirm(`Draft ${batchLabel(no)}: ${plural(n, "approved lead")}. Drafting makes LLM calls, and they are paid only if allow_paid_gemini is on (Settings). Queue the draft job?`)) return;
    return act(() => draftBatch(no).catch(queued), `Draft queued for ${batchLabel(no)}`).then(loadToDraft);
  };
  const regenerate = () => {
    if (!window.confirm(
      `Regenerate ${plural(scope.inBatch, "unapproved draft")} in ${batchLabel(selNo)} with your instruction?`
      + (scope.elsewhere ? ` ${plural(scope.elsewhere, "draft")} in other batches came from the same scrape run and are rewritten too.` : "")
      + " Approved drafts are left alone, drafts you edited are rewritten. Drafting makes LLM calls, and they are paid only if allow_paid_gemini is on (Settings).",
    )) return;
    return act(async () => { for (const id of scope.intakeIds) await redraftBatch(id, instr).catch(queued); setInstr(""); }, "Regenerate queued: unapproved drafts will be redrafted with this instruction");
  };
  const startEdit = (t: DraftTouch) => { setEditing(t.id); setSubj(t.subject ?? ""); setBody(t.body ?? ""); };
  const save = (id: string) => act(async () => {
    await saveDraftEdit(id, subj, body);
    setEditing(null);
    await checkDrafts().catch(() => {}); // an identical check job already queued is fine
  }, "Saved, checking...");

  const editor = (t: DraftTouch) => <DraftEditor subject={subj} body={body} onSubject={setSubj} onBody={setBody} onSave={() => save(t.id)} onCancel={() => setEditing(null)} />;
  const to = (t: DraftTouch) => <>To {t.leads.owner_name ?? "no owner name"}, {t.leads.owner_email ?? "no email"}<br />{vectorWord(t.leads.vector)}. {laneWord(t.leads.signal_led)}.</>;
  const canEdit = (t: DraftTouch) => ["drafted", "held", "edited", "approved"].includes(t.status);
  const heldNote = (t: DraftTouch) => t.status === "held" && <p className="err">Held: {t.problems.map(humanize).join(", ") || "failed a check"}. Edit it before it can be approved.</p>;

  return (
    <>
      <PageHeader title="Drafts" summary={summary} next={next} />
      {msg && <p className="msg" role="status">{msg}</p>}{err && <p className="err" role="alert">{err}</p>}

      <Section title="Write drafts" count={toDraftTotal} defaultOpen={toDraft.length > 0}>
        <p>Writing drafts asks the AI to write the first email for each approved lead. Nothing is sent.</p>
        {toDraft.map(([no, n]) => (
          <div className="bar" key={no}>
            <button onClick={() => draftNow(no, n)}>Write drafts for {batchLabel(no)}</button>
            <span>{plural(n, "approved lead")} not drafted yet</span>
          </div>
        ))}
        {!toDraft.length && <p className="muted">No approved leads are waiting for drafts.</p>}
      </Section>

      {loaded && !nos.length && (
        <EmptyState
          text="There are no drafts to review yet. First approve leads on the Review page, then write the drafts above."
          action={<Link className="btn primary" href="/review">Go to Review</Link>}
        />
      )}

      {nos.length > 0 && (
        <>
          <h2>Choose a batch</h2>
          <div className={s.picker} role="group" aria-label="Choose a batch of drafts">
            {nos.map((no) => {
              const c = draftCounts(inBatch(no));
              const sk = skipped.filter((l) => sameBatch(l.batch_no, no)).length;
              const extra = countsLine([[c.held, "held"], [c.checking, "being checked"], [c.approved, "approved"], [sk, "skipped"]], "");
              return (
                <button key={batchKey(no)} className={s.pick} aria-pressed={batchKey(no) === key} onClick={() => setSel(batchKey(no))}>
                  <strong>{batchLabel(no)}</strong>
                  <span>{c.ready ? `${plural(c.ready, "draft")} ready` : "No drafts ready"}</span>
                  {extra && <span className="muted">{extra}</span>}
                  {batchKey(no) === key && <span className={s.here}>Showing these drafts</span>}
                </button>
              );
            })}
          </div>
        </>
      )}

      {selNo !== undefined && (
        <>
          <h2>{batchLabel(selNo)}</h2>
          <p>{countsLine([[here.ready, "ready to review"], [here.held, "held"], [here.checking, "being checked"], [here.approved, "approved"]], "No unsent drafts in this batch")}.</p>
          {redrafting && <p className="msg">Regenerating this batch. Approval is off until it finishes.</p>}
          {lastInstr && <p className="muted">Last regenerate instruction: {lastInstr}</p>}

          <Section title="Check a sample first" count={sample.length} defaultOpen>
            {!sample.length && <p className="muted">No drafts are ready to review in this batch.</p>}
            {cur && (
              <>
                <p className={s.step}>Draft {Math.min(pos + 1, sample.length)} of {sample.length}. Read it, then choose Looks good or Flag a problem.</p>
                <DraftCard name={cur.leads.name} badge={touchBadge(cur.status)} to={to(cur)}>
                  {heldNote(cur)}
                  {editing === cur.id ? editor(cur) : (
                    <>
                      <DraftText subject={cur.subject} body={cur.body} />
                      <div className="bar">
                        <button className="primary" disabled={pos >= sample.length - 1} onClick={() => setPos(pos + 1)}>Looks good</button>
                        {canEdit(cur) && <button onClick={() => startEdit(cur)}>Edit</button>}
                        <button className={flagged.has(cur.id) ? "danger" : ""} onClick={() => setFlagged((f) => new Set(f).add(cur.id))}>Flag a problem</button>
                        <button disabled={pos === 0} onClick={() => setPos(pos - 1)}>Back</button>
                      </div>
                      {flagged.has(cur.id) && <p className="err">Flagged and left out of Approve all. Edit it, or regenerate the batch with an instruction below.</p>}
                      {pos >= sample.length - 1 && <p className="muted">End of the sample.</p>}
                    </>
                  )}
                </DraftCard>
              </>
            )}
          </Section>

          <Card title="Approve or regenerate">
            <p>When the sample looks right, approve every ready draft at once. Approving does not send anything. Sending is a separate step on the Send page.</p>
            <div className="bar">
              <button className="primary" disabled={!readyIds.length || redrafting} onClick={() => act(() => approveTouches(readyIds), `Approved ${readyIds.length}`)}>Approve all {readyIds.length} ready {readyIds.length === 1 ? "draft" : "drafts"}</button>
            </div>
            <div className={s.instr}>
              <Field label="Not right? Give an instruction for the whole batch" hint="For example: use a warmer opener. Approved drafts are left alone.">
                <textarea rows={2} value={instr} onChange={(e) => setInstr(e.target.value)} />
              </Field>
            </div>
            <button disabled={!instr.trim() || redrafting || !scope.intakeIds.length} onClick={regenerate}>Regenerate drafts with this instruction</button>
          </Card>

          <Section title="All drafts in this batch" count={mine.length - held.length}>
            {mine.filter((t) => t.status !== "held").map((t) => (
              <DraftCard key={t.id} name={t.leads.name} badge={touchBadge(t.status)} to={to(t)}>
                {editing === t.id ? editor(t) : (
                  <>
                    <DraftText subject={t.subject} body={t.body} />
                    <div className="bar">
                      {t.status === "drafted" && <button className="primary" disabled={redrafting} onClick={() => act(() => approveTouches([t.id]), "Approved")}>Approve this draft</button>}
                      {canEdit(t) && <button onClick={() => startEdit(t)}>Edit</button>}
                    </div>
                  </>
                )}
              </DraftCard>
            ))}
            {mine.length === held.length && <p className="muted">No other drafts in this batch.</p>}
          </Section>

          <Section title="Held and skipped" count={held.length + skippedHere.length}>
            <p className="muted">Held drafts failed a check and cannot be approved until you edit them. Skipped leads were never drafted.</p>
            {held.map((t) => (
              <DraftCard key={t.id} name={t.leads.name} badge={touchBadge(t.status)} to={to(t)}>
                {heldNote(t)}
                {editing === t.id ? editor(t) : (
                  <>
                    <DraftText subject={t.subject} body={t.body} />
                    <div className="bar"><button onClick={() => startEdit(t)}>Edit</button></div>
                  </>
                )}
              </DraftCard>
            ))}
            {skippedHere.map((l) => (
              <Card key={l.id}>
                <div className={m.head}><h3>{l.name}</h3><StatusBadge kind="idle">Not drafted</StatusBadge></div>
                <p>{rejectReason(l.reject_reason)}</p>
              </Card>
            ))}
            {!held.length && !skippedHere.length && <p className="muted">Nothing held and nothing skipped.</p>}
          </Section>
        </>
      )}
    </>
  );
}
