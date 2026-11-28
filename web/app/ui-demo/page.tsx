"use client";

// TEMPORARY: demo of the UI kit for the lead's browser review. No data, no login. The lead deletes this folder after review.

import { useState } from "react";
import { BarChartBox, LineChartBox, StackedBarBox } from "@/components/ui/Charts";
import { Card } from "@/components/ui/Card";
import { Drawer } from "@/components/ui/Drawer";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { SearchSelect } from "@/components/ui/SearchSelect";
import { Section } from "@/components/ui/Section";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { JOB_KINDS, jobDescription, jobName } from "@/lib/jobNames";
import { REJECT_REASONS, STATUS_GROUPS, rejectReason, statusKind, statusWord } from "@/lib/labels";

const BATCHES = [{ value: "", label: "All batches" }, { value: "3", label: "Batch 03" }, { value: "4", label: "Batch 04" }, { value: "none", label: "Not in a batch yet" }, { value: "5", label: "Batch 05, a longer name to test wrapping" }];
const THEMES = ["cream", "light", "dark"] as const;

function ThemeSample({ theme }: { theme: (typeof THEMES)[number] }) {
  return (
    <div data-theme={theme} style={{ padding: 20, border: "1px solid var(--line)", borderRadius: 10 }}>
      <h3>{theme} theme</h3>
      <p>Body text on this theme. <span className="muted">Muted text on this theme.</span> <a href="#themes">A link</a></p>
      <div className="bar">
        <button>Secondary</button><button className="primary">Primary</button><button className="danger">Danger</button>
        <StatusBadge kind="ok">Ready</StatusBadge><StatusBadge kind="warn">Check</StatusBadge><StatusBadge kind="bad">Stopped</StatusBadge>
        <StatusBadge kind="wait">Waiting</StatusBadge><StatusBadge kind="idle">Off</StatusBadge>
      </div>
      <ProgressBar label="Batch 03 numbered" value={32} max={100} />
    </div>
  );
}

export default function UiDemo() {
  const [tab, setTab] = useState("ready");
  const [batch, setBatch] = useState("");
  const [drawer, setDrawer] = useState(false);
  return (
    <>
      <PageHeader
        title="UI kit demo" summary="Temporary page that shows every shared component. Open Display in the left menu to try text size, spacing, font and colours."
        next={{ href: "/leads", label: "Next: open Leads" }}
      />

      <h2 id="themes">Three themes side by side</h2>
      <div className="grid">{THEMES.map((t) => <ThemeSample key={t} theme={t} />)}</div>

      <h2>Stat cards</h2>
      <div className="grid">
        <StatCard label="Open batch" value="32 of 100" hint="Batch 03 numbered" />
        <StatCard label="Drafts waiting" value={5} hint="Approve them on Drafts" />
        <StatCard label="Replies to read" value="n/a" />
      </div>

      <h2>Status badges</h2>
      <div className="bar">
        {(["ok", "warn", "bad", "wait", "idle"] as const).map((k) => <StatusBadge key={k} kind={k}>{k === "ok" ? "Running" : k === "warn" ? "Check this" : k === "bad" ? "Stopped" : k === "wait" ? "Waiting" : "Off"}</StatusBadge>)}
      </div>
      <p className="muted">Lead statuses from labels.ts, by group:</p>
      {STATUS_GROUPS.map((g) => (
        <div className="bar" key={g.id}>
          <strong>{g.label}</strong>
          {g.statuses.map((s) => <StatusBadge key={s} kind={statusKind(s)}>{statusWord(s)}</StatusBadge>)}
        </div>
      ))}

      <h2>Cards, sections, empty state</h2>
      <Card title="A card"><p>Card padding is 20px. Text columns stop at 70 characters so lines stay short enough to read.</p></Card>
      <Section title="Open section" count={3} defaultOpen><p>Sections use the native details element, so the keyboard works without extra code.</p></Section>
      <Section title="Closed section" count="12"><p>Hidden until opened.</p></Section>
      <EmptyState text="No drafts yet. Approve leads on the Review page first." action={<a className="btn" href="/review">Go to Review</a>} />

      <h2>Tabs, drawer, fields</h2>
      <Tabs label="Lead lists" tabs={[{ id: "ready", label: "Ready to draft", count: 12 }, { id: "all", label: "All leads", count: 300 }]} value={tab} onChange={setTab}>
        <p>Showing the {tab === "ready" ? "Ready to draft" : "All leads"} list. Use the arrow keys to switch tabs.</p>
        <button onClick={() => setDrawer(true)}>Open the drawer</button>
      </Tabs>
      <Drawer open={drawer} onClose={() => setDrawer(false)} title="Example lead">
        <Section title="Contact" defaultOpen><p>Owner name, title and email would go here.</p></Section>
        <Section title="Why chosen"><p>The signal with its source link.</p></Section>
      </Drawer>
      <Card>
        <Field label="Daily budget in dollars" hint="Used as a soft cap."><input type="number" defaultValue={5} /></Field>
        <Field label="Instruction for the whole batch" error="Write at least a few words."><textarea rows={2} defaultValue="" /></Field>
        <SearchSelect label="Outreach batch" options={BATCHES} value={batch} onChange={setBatch} />
        <p className="muted">Chosen value: {batch === "" ? "All batches" : batch}</p>
        <ProgressBar label="Drafted" value={5} max={100} />
        <ProgressBar label="Sent" value={0} max={100} />
      </Card>

      <h2>Charts (sample numbers, not real data)</h2>
      <BarChartBox title="Leads per stage right now" summary="Sample: Found 40, Checked 25, Owner found 12, Draft ready 5." rows={[{ name: "Found", value: 40 }, { name: "Checked", value: 25 }, { name: "Owner found", value: 12 }, { name: "Draft ready", value: 5 }]} valueLabel="Leads" />
      <StackedBarBox
        title="Batch funnel" summary="Sample: Batch 03 has 100 leads, 60 with owners, 5 drafted, 0 sent."
        series={[{ key: "leads", label: "Leads" }, { key: "owners", label: "With owner" }, { key: "drafted", label: "Drafted" }]}
        rows={[{ name: "Batch 03", leads: 40, owners: 55, drafted: 5 }, { name: "Batch 04", leads: 20, owners: 4, drafted: 0 }]}
      />
      <LineChartBox
        title="Sends per day" summary="Sample: sends rise from 0 to 22 over seven days."
        series={[{ key: "sent", label: "Sent" }, { key: "replies", label: "Replies" }]}
        rows={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((name, i) => ({ name, sent: [0, 4, 9, 12, 16, 0, 22][i], replies: [0, 0, 1, 1, 2, 0, 3][i] }))}
      />

      <h2>Tables</h2>
      <p className="muted">Stacked cards below 900px (use className="table table-cards" and data-label on each td):</p>
      <table className="table table-cards">
        <thead><tr><th>Business</th><th>Owner</th><th>Stage</th><th>Batch</th><th>Updated</th></tr></thead>
        <tbody>
          <tr className="row" tabIndex={0}><td data-label="Business">Example Aesthetics<div className="muted">example.com</div></td><td data-label="Owner">A. Owner<div className="muted">Founder</div></td><td data-label="Stage"><StatusBadge kind="ok">Owner found</StatusBadge></td><td data-label="Batch">Batch 03</td><td data-label="Updated">26 Nov</td></tr>
          <tr className="row" tabIndex={0}><td data-label="Business">Sample Med Spa<div className="muted">sample.example</div></td><td data-label="Owner">n/a</td><td data-label="Stage"><StatusBadge kind="idle">No owner found</StatusBadge></td><td data-label="Batch">none</td><td data-label="Updated">25 Nov</td></tr>
        </tbody>
      </table>

      <h2>Old classes (kept working for pages not yet migrated)</h2>
      <div className="card">
        <div className="bar"><button>Button</button><button className="primary">Primary</button><button className="danger">Danger</button><button disabled>Disabled</button>
          <span className="pill">pill</span><span className="pill ok">pill ok</span><span className="pill bad">pill bad</span></div>
        <input placeholder="Input" /> <select><option>Select</option></select> <label><input type="checkbox" /> has email</label>
        <p className="msg">A message line (.msg).</p><p className="err">An error line (.err).</p>
        <pre className="draft">{"Subject: A draft preview\n\nHi there, this is how a draft body looks in pre.draft."}</pre>
        <blockquote>A quoted line from a source page.</blockquote>
        <table><thead><tr><th>Legacy table</th><th>Count</th></tr></thead><tbody><tr className="row"><td>Row one</td><td>3</td></tr></tbody></table>
      </div>

      <h2>Reject reasons and job names</h2>
      <Section title="Reject reasons" count={Object.keys(REJECT_REASONS).length}>
        <ul>{Object.keys(REJECT_REASONS).map((r) => <li key={r}><code>{r}</code>: {rejectReason(r)}</li>)}</ul>
      </Section>
      <Section title="Job names" count={JOB_KINDS.length}>
        <ul>{JOB_KINDS.map((k) => <li key={k}><strong>{jobName(k)}</strong> <code>{k}</code>: {jobDescription(k)}</li>)}</ul>
      </Section>
    </>
  );
}
