"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useRequireSession } from "@/lib/useRequireSession";
import { approveTouches, checkDrafts, clearPause, draftFollowups, markFailed, markSent, pauseSending, saveDraftEdit, skipTouch, startSending, unapproveTouches } from "@/lib/actions";
import { fetchAll } from "@/lib/fetchAll";
import { batchKey, batchLabel, bounceLine, countsLine, firstBounceLine, plural, sameBatch, sendGroups, sendingBanner, sortedBatchNos } from "@/lib/batchGroups";
import { humanize } from "@/lib/labels";
import type { Mailbox, Touch } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Section } from "@/components/ui/Section";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { DraftCard, DraftEditor, DraftText } from "@/components/messages/Draft";
import { touchBadge } from "@/components/messages/words";
import s from "./page.module.css";

type T = Touch & { leads: { name: string; owner_name: string | null; place_id: string; mailbox_id: string | null; status: string; batch_no: number | null } };
const COLS = "id,lead_id,touch_no,status,subject,body,scheduled_for,sent_at,send_at,outcome,problems,leads!inner(name,owner_name,place_id,mailbox_id,status,batch_no)";
const day = (iso: string | null) => (iso ?? "").slice(0, 10);
// enqueueJobOnce refuses a second identical open job with "an identical job is already open".
const queued = (e: Error): never => { throw new Error(e.message.includes("already open") ? "already queued" : e.message); };
const ago = (iso: string | null) => (iso ? Math.floor((Date.now() - Date.parse(iso)) / 864e5) : 0);
const when = (iso: string) => new Date(iso).toLocaleString();

export default function Send() {
  const ready = useRequireSession();
  const [tab, setTab] = useState("today");
  const [mb, setMb] = useState<Mailbox | null>(null);
  const [on, setOn] = useState(false);
  const [open, setOpen] = useState<T[]>([]);
  const [sent, setSent] = useState<T[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [subj, setSubj] = useState("");
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      const page = (statuses: string[]) => fetchAll<T>((a, b) => supabase.from("touches").select(COLS).in("status", statuses).order("id").range(a, b) as unknown as PromiseLike<{ data: T[] | null; error: { message: string } | null }>);
      const [m, st, o, se] = await Promise.all([
        supabase.from("mailboxes").select("*").order("enabled_on", { ascending: false, nullsFirst: false }).limit(1),
        supabase.from("settings").select("value").eq("key", "sending_on"),
        page(["drafted", "held", "edited", "approved", "scheduled", "sending"]),
        page(["sent"]),
      ]);
      if (m.error || st.error) throw new Error((m.error ?? st.error)!.message);
      setErr(""); setMb((m.data?.[0] as Mailbox) ?? null); setOn(st.data?.[0]?.value === true); setOpen(o); setSent(se); setLoaded(true);
    } catch (e) { setErr((e as Error).message); }
  }, []);
  useEffect(() => { if (ready) load(); }, [ready, load]);
  const checking = open.some((t) => t.status === "edited");
  useEffect(() => { if (checking) { const i = setInterval(load, 4000); return () => clearInterval(i); } }, [checking, load]);
  if (!ready) return null;

  async function act(fn: () => Promise<unknown>, ok = "") {
    setMsg(""); setErr("");
    try { await fn(); setMsg(ok); await load(); } catch (e) { setErr((e as Error).message); }
  }

  const today = new Date().toISOString().slice(0, 10);
  const mine = (t: T) => !mb || t.leads.mailbox_id === mb.id;
  // One source of truth: the Python send tick stamps the allowance (gtm/send.py today_allowance).
  const allowance = mb?.allowance_date === today && mb.allowance_today != null ? mb.allowance_today : null;
  const sentTodayList = sent.filter((t) => mine(t) && day(t.sent_at) === today);
  const wk = sent.filter((t) => mine(t) && ago(t.sent_at) < 7);
  const bounced = wk.filter((t) => t.leads.status === "bounced").length;
  const wkFirst = wk.filter((t) => t.touch_no === 1);
  const bouncedFirst = wkFirst.filter((t) => t.leads.status === "bounced").length;
  const stuck = open.filter((t) => t.status === "sending");
  const first = open.filter((t) => t.touch_no === 1 && t.status !== "sending");
  const follow = open.filter((t) => t.touch_no > 1 && t.status !== "sending");
  const ready1 = follow.filter((t) => t.status === "drafted").map((t) => t.id);
  const t1 = (leadId: string) => sent.find((t) => t.lead_id === leadId && t.touch_no === 1);
  const banner = sendingBanner({ on, paused: !!mb?.paused, sentToday: sentTodayList.length, allowance });
  const g = sendGroups([...first, ...follow], today);

  const summary = !loaded ? "Loading."
    : !mb ? "No mailbox is set up yet, so nothing can send."
    : `${banner.text}. ${countsLine([[g.approved.length, "approved and waiting to go out"], [g.waiting.length, "waiting for approval"]], "No emails are waiting")}.`;
  const waitingFirst = sendGroups(first, today).waiting.length;
  const next = loaded && waitingFirst ? { href: "/drafts", label: "Next: review the drafts" } : undefined;

  const draftDue = () => {
    if (!window.confirm("Draft the Touch 2 and Touch 3 follow-ups that are due. Drafting uses fixed text and costs nothing. Queue the follow-up job?")) return;
    return act(() => draftFollowups().catch(queued), "Follow-up drafting queued");
  };
  const startEdit = (t: T) => { setEditing(t.id); setSubj(t.subject ?? ""); setBody(t.body ?? ""); };
  const save = (id: string) => act(async () => { await saveDraftEdit(id, subj, body); setEditing(null); await checkDrafts().catch(() => {}); }, "Saved, checking...");

  // One Section per outreach batch, newest first. Approved and waiting entries are `draw`n (a compact line on Today, a full card on Follow-ups); sent today is always a compact line.
  const batches = (items: T[], asCard: boolean) => {
    const nos = sortedBatchNos(items.map((t) => t.leads.batch_no));
    if (!nos.length) return null;
    return nos.map((no) => {
      const b = sendGroups(items.filter((t) => sameBatch(t.leads.batch_no, no)), today);
      const todo = b.approved.length + b.waiting.length;
      const group = (title: string, list: T[], cards: boolean) => list.length > 0 && (
        <div className={s.group}>
          <h3>{title} ({list.length})</h3>
          {cards ? list.map((t) => <div key={t.id}>{card(t)}</div>)
            : <ul className={s.list}>{list.map((t) => <li className={s.line} key={t.id}>{lineWithDrafts(t)}</li>)}</ul>}
        </div>
      );
      return (
        <Section key={batchKey(no)} title={batchLabel(no)} count={todo + b.sentToday.length} defaultOpen={todo > 0}>
          <p>{countsLine([[b.approved.length, "will send"], [b.waiting.length, "waiting for approval"], [b.sentToday.length, "sent today"]], "Nothing to show")}.</p>
          {group("Approved, will send", b.approved, asCard)}
          {group("Waiting for approval", b.waiting, asCard)}
          {group("Sent today", b.sentToday, false)}
        </Section>
      );
    });
  };

  const line = (t: T) => {
    const b = touchBadge(t.status);
    return (
      <>
        <div className={s.lineHead}><strong>{t.leads.name}</strong><StatusBadge kind={b.kind}>{b.word}</StatusBadge></div>
        <p className={s.lineMeta}>
          {t.leads.owner_name ?? "No owner name"}. Touch {t.touch_no}. {t.subject || "No subject"}
          {t.status === "scheduled" && t.send_at ? `. Planned ${when(t.send_at)}` : ""}
          {t.status === "approved" ? ". Not scheduled yet: it waits for the sending window or the daily allowance" : ""}
          {t.status === "sent" && t.sent_at ? `. Sent ${when(t.sent_at)}` : ""}
        </p>
      </>
    );
  };
  const lineWithDrafts = (t: T) => (
    <>
      {line(t)}
      {["drafted", "held", "edited"].includes(t.status) && t.touch_no === 1 && <p className={s.lineMeta}>Review and approve it on <Link href="/drafts">Drafts</Link>.</p>}
    </>
  );

  const card = (t: T) => {
    const f = t1(t.lead_id);
    const overdue = !!t.scheduled_for && t.scheduled_for < today;
    return (
      <DraftCard
        name={t.leads.name} badge={touchBadge(t.status)}
        to={<>{t.leads.owner_name ?? "No owner name"}. Touch {t.touch_no}. {f ? `${plural(ago(f.sent_at), "day")} since Touch 1.` : "Touch 1 not found."}{f?.outcome ? ` Outcome of Touch 1: ${humanize(f.outcome)}.` : ""}{t.send_at ? ` Planned ${when(t.send_at)}.` : ""}</>}
      >
        {overdue && <div className="bar"><StatusBadge kind="bad">Overdue</StatusBadge></div>}
        {t.status === "held" && <p className="err">Held: {t.problems.map(humanize).join(", ") || "failed a check"}. Edit it before it can be approved.</p>}
        {f && <details><summary>Original email: {f.subject}</summary><pre className="draft">{f.body}</pre></details>}
        {editing === t.id ? (
          <DraftEditor subject={subj} body={body} onSubject={setSubj} onBody={setBody} onSave={() => save(t.id)} onCancel={() => setEditing(null)} rows={8} />
        ) : (
          <>
            <DraftText subject={t.subject} body={t.body} />
            <div className="bar">
              {t.status === "approved"
                ? <button onClick={() => act(() => unapproveTouches([t.id]), "Unapproved")}>Unapprove</button>
                : <button className="primary" disabled={t.status !== "drafted"} onClick={() => act(() => approveTouches([t.id]), "Approved")}>Approve</button>}
              <button onClick={() => startEdit(t)}>Edit</button>
              {t.status !== "scheduled" && <button className="danger" onClick={() => act(() => skipTouch(t.id), "Skipped")}>Skip</button>}
            </div>
          </>
        )}
      </DraftCard>
    );
  };

  const todayItems = [...first, ...sentTodayList.filter((t) => t.touch_no === 1)];
  const followItems = [...follow, ...sentTodayList.filter((t) => t.touch_no > 1)];
  return (
    <>
      <PageHeader title="Send" summary={summary} next={next} />
      {msg && <p className="msg" role="status">{msg}</p>}{err && <p className="err" role="alert">{err}</p>}

      {loaded && !mb && <EmptyState text="No mailbox is set up yet. Add one from the terminal: gtm mailbox add --address you@kodoai.xyz" />}
      {mb && (
        <Card>
          <div className={s.banner}>
            <StatusBadge kind={banner.kind}>{banner.text}</StatusBadge>
            {on ? <button onClick={() => act(pauseSending, "Sending paused")}>Pause sending</button>
                : <button className="primary" disabled={mb.paused} onClick={() => act(startSending, "Sending started")}>Start sending</button>}
          </div>
          {mb.paused && (
            <>
              <p className="err">This mailbox is paused. {mb.paused_reason ?? "No reason was saved."}</p>
              <div className="bar"><button onClick={() => act(() => clearPause(mb.id), "Pause cleared")}>I have looked, clear the pause</button></div>
            </>
          )}
          <p>
            Mailbox: {mb.address}. {allowance === null ? "Today's allowance is not worked out yet. It is set when sending runs." : `Today's allowance is ${plural(allowance, "email")}.`} {plural(sentTodayList.length, "email")} sent today.
          </p>
          <p>{bounceLine(bounced, wk.length)} {firstBounceLine(bouncedFirst, wkFirst.length)}</p>
          <p>Sending pauses by itself when 3 or more of the last 30 first emails bounced (and more than 3%).</p>
          <p className="muted">Emails go out Monday to Friday, 7:00 to 11:00 in each lead&apos;s local time, a few minutes apart.</p>
        </Card>
      )}

      <Tabs
        label="Send views" value={tab} onChange={setTab}
        tabs={[{ id: "today", label: "Today", count: first.length }, { id: "follow", label: "Follow-ups", count: follow.length }]}
      >
        {tab === "today" && (
          <>
            <p className={s.intro}>These are first emails (Touch 1). Write and approve them on <Link href="/drafts">Drafts</Link>. Approved emails go out when sending is on.</p>
            {batches(todayItems, false) ?? <EmptyState text="No first emails are waiting and none went out today. Write drafts on the Drafts page first." action={<Link className="btn primary" href="/drafts">Go to Drafts</Link>} />}
            {stuck.length > 0 ? (
              <Section title="Stuck in sending" count={stuck.length} defaultOpen>
                <p>A touch was claimed but never confirmed, for example after a crash. Check Gmail Sent, then pick.</p>
                {stuck.map((t) => (
                  <Card key={t.id}>
                    <div className="bar">
                      <strong>{t.leads.name}</strong><StatusBadge kind="wait">Touch {t.touch_no}</StatusBadge>
                      <button onClick={() => act(() => markSent(t.id), "Marked sent")}>It was sent, mark sent</button>
                      <button className="danger" onClick={() => act(() => markFailed(t.id), "Returned to approved")}>It was not sent, mark failed</button>
                    </div>
                  </Card>
                ))}
              </Section>
            ) : <p className="muted">Nothing is stuck in sending.</p>}
          </>
        )}

        {tab === "follow" && (
          <>
            <p className={s.intro}>Touch 2 and Touch 3 are the follow-ups. They appear here when they are due.</p>
            <div className="bar">
              <button onClick={draftDue}>Draft follow-ups</button>
              <button className="primary" disabled={!ready1.length} onClick={() => act(() => approveTouches(ready1), `Approved ${ready1.length}`)}>Approve all {ready1.length} ready</button>
            </div>
            <p className="muted">Replies last checked: {mb?.replies_checked_at ? when(mb.replies_checked_at) : "never"}.{follow.some((t) => t.status === "edited") && " Checking drafts..."}</p>
            {batches(followItems, true) ?? <EmptyState text="No follow-ups are waiting. Touch 2 and Touch 3 appear here when they are due." />}
          </>
        )}
      </Tabs>
    </>
  );
}
