"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useRequireSession } from "@/lib/useRequireSession";
import type { Mailbox, Touch } from "@/lib/types";
import { clearPause } from "@/lib/actions";
import { fetchAll } from "@/lib/fetchAll";
import { plural } from "@/lib/batchGroups";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Section } from "@/components/ui/Section";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DraftCard, DraftText } from "@/components/messages/Draft";
import { touchBadge } from "@/components/messages/words";
import m from "@/components/messages/messages.module.css";

const TOUCH_COLS = "id,lead_id,touch_no,status,subject,body,scheduled_for,sent_at,outcome,leads(name,owner_email,status,mailbox_id)";
const today = () => new Date().toISOString().slice(0, 10);

export default function Outreach() {
  const ready = useRequireSession();
  const [mailboxes, setMailboxes] = useState<Mailbox[]>([]);
  const [touches, setTouches] = useState<Touch[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      const [mb, t] = await Promise.all([
        supabase.from("mailboxes").select("*").order("address"),
        fetchAll<Touch>((a, b) => supabase.from("touches").select(TOUCH_COLS).order("scheduled_for", { ascending: true }).order("id").range(a, b) as unknown as PromiseLike<{ data: Touch[] | null; error: { message: string } | null }>),
      ]);
      if (mb.error) throw new Error(mb.error.message);
      setErr(""); setMailboxes(mb.data ?? []); setTouches(t); setLoaded(true);
    } catch (e) { setErr((e as Error).message); }
  }, []);
  useEffect(() => { if (ready) load(); }, [ready, load]);
  if (!ready) return null;

  const act = async (fn: () => Promise<void>) => { try { await fn(); await load(); } catch (e) { setErr((e as Error).message); } };
  const mbAddr = (id: string | null) => mailboxes.find((x) => x.id === id)?.address ?? "no mailbox";
  const drafts = touches.filter((t) => t.status === "drafted");
  const sentToday = (x: Mailbox) => touches.filter((t) => t.status === "sent" && (t.sent_at ?? "").slice(0, 10) === today() && t.leads?.mailbox_id === x.id).length;
  const allowance = (x: Mailbox) => (x.allowance_date === today() && x.allowance_today != null ? x.allowance_today : null);
  const byLead = new Map<string, Touch[]>();
  touches.forEach((t) => byLead.set(t.lead_id, [...(byLead.get(t.lead_id) ?? []), t]));
  const tracker = [...byLead.entries()].filter(([, ts]) => ts[0].leads?.status === "sent");

  const summary = !loaded ? "Loading."
    : `${plural(mailboxes.length, "mailbox", "mailboxes")}, ${plural(drafts.length, "draft")} waiting, ${plural(tracker.length, "sequence")} in progress. Start and pause sending on the Send page.`;

  return (
    <>
      <PageHeader title="Outreach" summary={summary} next={{ href: "/send", label: "Go to Send" }} />
      {err && <p className="err" role="alert">{err}</p>}

      <Section title="Mailboxes" count={mailboxes.length} defaultOpen>
        {loaded && !mailboxes.length && <EmptyState text="No mailbox is set up yet. Add one from the terminal: gtm mailbox add --address you@kodoai.xyz" />}
        <div className="grid">
          {mailboxes.map((x) => (
            <Card key={x.id}>
              <div className={m.head}>
                <h3>{x.address}</h3>
                {x.paused ? <StatusBadge kind="bad">Paused</StatusBadge> : <StatusBadge kind="ok">Active</StatusBadge>}
              </div>
              <p>
                {x.enabled_on ? `Enabled on ${x.enabled_on}.` : "Not enabled yet."} The daily cap is {plural(x.daily_cap, "email")}.{" "}
                {allowance(x) === null ? "Today's allowance is not worked out yet." : `Today's allowance is ${plural(allowance(x)!, "email")}.`} {plural(sentToday(x), "email")} sent today.
              </p>
              {x.paused && <p className="err">{x.paused_reason ?? "No reason was saved."}</p>}
              {x.paused && <button onClick={() => act(() => clearPause(x.id))}>I have looked, clear the pause</button>}
            </Card>
          ))}
        </div>
      </Section>

      <Section title="Drafts waiting" count={drafts.length}>
        <p className="muted">Edit drafts on the Drafts page. The text saved there is what goes out.</p>
        {drafts.map((t) => {
          const due = (t.scheduled_for ?? "9") <= today() && t.touch_no > 1;
          return (
            <DraftCard
              key={t.id} name={t.leads?.name ?? "n/a"} badge={due ? { kind: "warn", word: "Follow-up due" } : touchBadge(t.status)}
              to={<>Touch {t.touch_no}. To {t.leads?.owner_email ?? "no email"} from {mbAddr(t.leads?.mailbox_id ?? null)}.</>}
            >
              <DraftText subject={t.subject} body={t.body} />
            </DraftCard>
          );
        })}
        {loaded && !drafts.length && (
          <EmptyState text="No drafts are waiting. Approve leads on Review first, then write drafts on the Drafts page." action={<Link className="btn primary" href="/review">Go to Review</Link>} />
        )}
      </Section>

      <Section title="Sequences" defaultOpen>
        <p>Every lead follows the same steps. Touch 1 goes out on day 0, Touch 2 on day 3 and Touch 3 on day 7. There is no Touch 4. A reply or a bounce stops the touches that are left.</p>
        <Section title="Sequences in progress" count={tracker.length}>
          {tracker.length > 0 && <table className="table table-cards">
            <thead><tr><th>Lead</th><th>Touch 1, day 0</th><th>Touch 2, day 3</th><th>Touch 3, day 7</th></tr></thead>
            <tbody>
              {tracker.map(([id, ts]) => {
                const cell = (n: number) => {
                  const t = ts.find((x) => x.touch_no === n);
                  if (!t) return <span className="muted">Not drafted</span>;
                  const b = touchBadge(t.status);
                  return <><StatusBadge kind={b.kind}>{b.word}</StatusBadge>{t.sent_at ? ` ${t.sent_at.slice(0, 10)}` : ""}</>;
                };
                return (
                  <tr key={id}>
                    <td data-label="Lead"><strong>{ts[0].leads?.name}</strong></td>
                    <td data-label="Touch 1, day 0">{cell(1)}</td>
                    <td data-label="Touch 2, day 3">{cell(2)}</td>
                    <td data-label="Touch 3, day 7">{cell(3)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>}
          {loaded && !tracker.length && <p className="muted">No sequences are running yet. A sequence starts when its first email is sent.</p>}
        </Section>
      </Section>
    </>
  );
}
