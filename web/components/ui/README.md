# UI kit

Shared pieces for every page. Import by file (`@/components/ui/Card`), not from a barrel, so a page does not load recharts unless it draws a chart. Styles live in `web/app/globals.css`; page-only styles go in the route's `page.module.css`. Route agents do not edit this folder, `globals.css`, `layout.tsx`, `lib/labels.ts` or `lib/jobNames.ts`: record the request in your report.

| Component | Props | Notes |
| --- | --- | --- |
| `PageHeader` | `{ title, summary, next?: { href, label } }` | `<h1>`, one plain sentence (what this is, what state), optional big next-action link. |
| `Card` | `{ title?, children, className? }` | Same look as the old `.card`. |
| `Section` | `{ title, count?, defaultOpen?, children }` | Native `<details>`. `count` shows as a pill. |
| `Drawer` | `{ open, onClose, title, children }` | Client. Native `<dialog>`; children mount only while open. Parent must set `open` false in `onClose`. |
| `Tabs` | `{ tabs: {id, label, count?}[], value, onChange, label, children? }` | Client, controlled. `children` is the panel; one shared table under both tabs is fine. |
| `StatusBadge` | `{ kind: "ok" \| "warn" \| "bad" \| "wait" \| "idle", children }` | Shape plus word: circle, triangle, square, ring, dash. Get the kind from `statusKind()`. |
| `StatCard` | `{ label, value, hint? }` | Use `"n/a"` for an empty value. |
| `Field` | `{ label, hint?, error?, children }` | Wraps exactly one control in a `<label>`. |
| `SearchSelect` | `{ options: {value, label}[], value, onChange, label, placeholder? }` | Client combobox: type to filter, arrows, Enter, Escape. Add an "All" option with value `""` for filters. |
| `ProgressBar` | `{ value, max, label }` | Writes "value of max" beside the bar. |
| `EmptyState` | `{ text, action? }` | Say why it is empty and what to do first. |
| `BarChartBox` | `{ title, summary, rows: {name, value}[], format?, valueLabel? }` | One series, horizontal, value at the bar end. |
| `StackedBarBox` | `{ title, summary, rows: ChartRow[], series: {key, label}[], format? }` | Horizontal stacked. A segment too narrow for its number shows it only in the table. |
| `LineChartBox` | `{ title, summary, rows: ChartRow[], series, format? }` | Last point of each line is labelled (all points for one short line). |

Charts (`@/components/ui/Charts`) are client components. `summary` is the one sentence a screen reader hears (`role="img"`); each chart also has a "Show as table" `<details>`. Palette is Okabe-Ito, max 4 series, no animation. Keep row names short (under about 28 characters). `ChartRow` is `{ name: string; [seriesKey]: number }`.

Other pieces: `AppNav` (sidebar and small-screen menu, used by `layout.tsx`), `DisplaySettings` (text size, spacing, font, colours; saved in localStorage, applied as `data-*` on `<html>`).

## Tables

Use `className="table table-cards"` and put `data-label="Field name"` on each `<td>`. Below 900px each row becomes a card with the field name above its value, so nothing scrolls sideways. A bare `<table>` still gets the same look but scrolls sideways under 900px until its page is migrated. Headers are bold sentence case, rows are 48px high. Clickable rows: `className="row"`.

## Old classes that still work

`.card .grid .bar .pill .pill.ok .pill.bad .detail .muted .msg .err .primary .danger pre.draft blockquote .evidence tr.row`. `.pill.ok` and `.pill.bad` now carry a circle and a square. Prefer the components above in new work.

## Plain-language text

`@/lib/labels`: `statusWord`, `statusKind`, `statusGroup`, `statusesOf`, `STATUS_GROUPS`, `rejectReason`, `humanize`. `@/lib/jobNames`: `jobName`, `jobDescription`, `JOB_KINDS`. An unknown value falls back to the raw text with underscores as spaces; an empty one is `n/a`.

## Example

```tsx
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { statusKind, statusWord } from "@/lib/labels";

<PageHeader title="Leads" summary="12 leads are ready to draft." next={{ href: "/drafts", label: "Write drafts" }} />
<StatusBadge kind={statusKind(lead.status)}>{statusWord(lead.status)}</StatusBadge>
```

See `/ui-demo` (temporary) for every component on one page.
