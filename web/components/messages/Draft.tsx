import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { BadgeKind } from "@/lib/labels";
import s from "./messages.module.css";

/** One email as a card: who it is for, its status badge, an optional line under the name, then whatever the page puts inside (text, editor, buttons). */
export function DraftCard({ name, badge, to, children }: { name: string; badge?: { kind: BadgeKind; word: string }; to?: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <div className={s.head}>
        <h3>{name}</h3>
        {badge && <StatusBadge kind={badge.kind}>{badge.word}</StatusBadge>}
      </div>
      {to && <p className={s.meta}>{to}</p>}
      {children}
    </Card>
  );
}

/** Subject line and body. The body stops at 70 characters a line. */
export function DraftText({ subject, body }: { subject: string | null; body: string | null }) {
  return (
    <>
      <p className={s.subject}><strong>Subject:</strong> {subject || "n/a"}</p>
      <pre className="draft">{body || "n/a"}</pre>
    </>
  );
}

/** Edit in place. The parent owns the text and the save; the text saved here is what goes out. */
export function DraftEditor({ subject, body, onSubject, onBody, onSave, onCancel, rows = 12 }: {
  subject: string; body: string; onSubject: (v: string) => void; onBody: (v: string) => void; onSave: () => void; onCancel: () => void; rows?: number;
}) {
  return (
    <div className={s.editor}>
      <Field label="Subject"><input value={subject} onChange={(e) => onSubject(e.target.value)} /></Field>
      <Field label="Email text" hint="The text you save here is what goes out."><textarea rows={rows} value={body} onChange={(e) => onBody(e.target.value)} /></Field>
      <div className="bar"><button className="primary" onClick={onSave}>Save changes</button><button onClick={onCancel}>Cancel</button></div>
    </div>
  );
}
