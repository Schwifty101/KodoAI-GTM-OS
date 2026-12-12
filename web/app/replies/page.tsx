"use client";

import { useCallback, useEffect, useState } from "react";
import { useRequireSession } from "@/lib/useRequireSession";
import { markBooked, setOutcome } from "@/lib/actions";
import { batchLabel, countsLine, plural } from "@/lib/batchGroups";
import { hint0017 } from "@/lib/metrics";
import { gmailThreadUrl, replyBucket, replyCounts, type ReplyBucket } from "@/lib/replies";
import { loadReplies, type ReplyRow } from "@/lib/repliesData";
import type { BadgeKind } from "@/lib/labels";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Section } from "@/components/ui/Section";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { laneWord, vectorWord } from "@/components/messages/words";
import m from "@/components/messages/messages.module.css";

const SECTIONS: { key: ReplyBucket; title: string; word: string; kind: BadgeKind; hint: string }[] = [
  { key: "look", title: "Needs a look", word: "Needs a look", kind: "warn", hint: "They replied, and nobody has marked it good or bad yet. Open the email in Gmail, then choose one." },
  { key: "positive", title: "Positive", word: "Positive", kind: "ok", hint: "These replies are positive. Mark a lead as booked once a meeting is set." },
  { key: "booked", title: "Booked", word: "Booked", kind: "ok", hint: "A meeting is booked." },
  { key: "declined", title: "Declined", word: "Declined", kind: "idle", hint: "They said no or asked to stop." },
  { key: "bounced", title: "Bounced (not replies)", word: "Bounced", kind: "bad", hint: "The email could not be delivered." },
];
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : "date not recorded");

export default function Replies() {
  const ready = useRequireSession();
  const [rows, setRows] = useState<ReplyRow[]>([]);
  const [address, setAddress] = useState<string | null>(null);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await loadReplies();
      setErr(""); setRows(r.rows); setAddress(r.address); setCheckedAt(r.checkedAt); setLoaded(true);
    } catch (e) { setErr(hint0017((e as Error).message)); }
  }, []);
  useEffect(() => { if (ready) load(); }, [ready, load]);
  if (!ready) return null;

  const act = async (fn: () => Promise<void>) => { try { await fn(); await load(); } catch (e) { setErr(hint0017((e as Error).message)); } };

  const c = replyCounts(rows);
  const total = c.look + c.positive + c.booked + c.declined; // a bounce is not a reply
  const read = `Replies were last read ${checkedAt ? when(checkedAt) : "never"}.`;
  const summary = !loaded ? "Loading replies."
    : total === 0 ? `No replies yet.${c.bounced ? ` ${plural(c.bounced, "email", "emails")} bounced (not replies).` : ""} ${read}`
    : `${plural(total, "reply", "replies")}: ${countsLine([[c.look, "need a look"], [c.positive, "positive"], [c.booked, "booked"], [c.declined, "declined"]], "")}.${c.bounced ? ` Also ${c.bounced} bounced (not replies).` : ""} ${read}`;

  return (
    <>
      <PageHeader title="Replies" summary={summary} />
      {err && <p className="err" role="alert">{err}</p>}

      {SECTIONS.map(({ key, title, word, kind, hint }) => {
        const list = rows.filter((r) => replyBucket(r.status, r.outcome) === key);
        return (
          <Section key={key} title={title} count={list.length} defaultOpen={key === "look"}>
            <p className="muted">{hint}</p>
            {list.map((r) => (
              <Card key={r.lead_id}>
                <div className={m.head}><h3>{r.name}</h3><StatusBadge kind={kind}>{word}</StatusBadge></div>
                <p className={m.meta}>{r.owner_email ?? "No email"}. {batchLabel(r.batch_no)}. Touch {r.touch_no}. {when(r.outcome_at)}.</p>
                <p className={m.meta}>{vectorWord(r.vector)}. {laneWord(r.lane === "signal-led")}.</p>
                <div className="bar">
                  {r.thread_id && address
                    ? <a className={key === "look" ? "btn primary" : "btn"} href={gmailThreadUrl(address, r.thread_id)} target="_blank" rel="noreferrer">Open in Gmail</a>
                    : <span className="muted">{r.thread_id ? `Gmail thread ${r.thread_id}` : "No Gmail thread was saved for this reply."}</span>}
                  {key === "look" && <>
                    <button onClick={() => act(() => setOutcome(r.lead_id, "positive"))}>Mark positive</button>
                    <button onClick={() => act(() => setOutcome(r.lead_id, "negative"))}>Mark negative</button>
                    <button onClick={() => act(() => setOutcome(r.lead_id, "other"))}>Mark other</button>
                  </>}
                  {(key === "look" || key === "positive") && <button className={key === "positive" ? "primary" : ""} onClick={() => act(() => markBooked(r.lead_id))}>Mark booked</button>}
                </div>
              </Card>
            ))}
            {!list.length && <p className="muted">Nothing here.</p>}
          </Section>
        );
      })}
    </>
  );
}
