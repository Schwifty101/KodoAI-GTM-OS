"use client";

import type { ReactNode } from "react";
import { Bar, BarChart, LabelList, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from "recharts";

/** Okabe-Ito, colour-blind safe. Max 4 series: extra series are dropped. */
export const PALETTE = ["#0072B2", "#E69F00", "#009E73", "#CC79A7"];
const ON_BAR = ["#FFFFFF", "#000000", "#000000", "#000000"]; // the readable text colour on each palette colour (5.2, 9.3, 6.1, 6.9 : 1)
const DASH = ["", "8 4", "2 4", "10 3 2 3"]; // line series also differ by dash pattern, not colour alone
const TICK = { fontSize: "1rem" }; // follows the Display text size

export type Series = { key: string; label: string };
export type ChartRow = { name: string; [series: string]: string | number };
type Fmt = (n: number) => string;
const plain: Fmt = (n) => String(n);

type Common = { title: string; /** One sentence read by screen readers: what the chart says. */ summary: string; format?: Fmt };

function Frame({ title, summary, height, series, rows, format, children }: Common & { height: number; series: Series[]; rows: ChartRow[]; children: ReactNode }) {
  return (
    <figure className="chartbox">
      <figcaption>{title}</figcaption>
      <div role="img" aria-label={summary} style={{ height }}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height }}>{children}</ResponsiveContainer>
      </div>
      {series.length > 1 && (
        <ul className="chart-legend">
          {series.map((s, i) => <li key={s.key}><span className="chart-swatch" style={{ background: PALETTE[i] }} />{s.label}</li>)}
        </ul>
      )}
      <details>
        <summary>Show as table</summary>
        <table className="table table-cards">
          <thead><tr><th>Name</th>{series.map((s) => <th key={s.key}>{s.label}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <td data-label="Name">{r.name}</td>
                {series.map((s) => <td key={s.key} data-label={s.label}>{typeof r[s.key] === "number" ? (format ?? plain)(r[s.key] as number) : "n/a"}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** The value at the end of a horizontal bar. Written by hand because recharts draws no label on a zero-width bar, which left zero rows looking empty. */
const endLabel = (fmt: Fmt) => function EndLabel(p: { x?: unknown; y?: unknown; width?: unknown; height?: unknown; value?: unknown }) {
  return <text x={Number(p.x) + Number(p.width) + 8} y={Number(p.y) + Number(p.height) / 2} dominantBaseline="central" fontSize="1rem" fill="var(--fg)">{fmt(Number(p.value))}</text>;
};

/** One series of horizontal bars, value written at the end of each bar. rows: [{ name: "Sent", value: 12 }]. valueLabel names the value column in the table. */
export function BarChartBox({ title, summary, rows, format, valueLabel = "Value" }: Common & { rows: { name: string; value: number }[]; valueLabel?: string }) {
  const fmt = format ?? plain;
  return (
    <Frame title={title} summary={summary} height={rows.length * 48 + 24} series={[{ key: "value", label: valueLabel }]} rows={rows} format={fmt}>
      <BarChart layout="vertical" data={rows} margin={{ top: 4, right: 64, bottom: 4, left: 8 }} barCategoryGap={10}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="name" width="auto" tick={TICK} tickLine={false} />
        <Bar dataKey="value" fill={PALETTE[0]} isAnimationActive={false}>
          <LabelList dataKey="value" content={endLabel(fmt)} />
        </Bar>
      </BarChart>
    </Frame>
  );
}

/** Horizontal stacked bars, one bar per row, one segment per series. A segment too narrow for its number shows it in the table only. */
export function StackedBarBox({ title, summary, rows, series, format }: Common & { rows: ChartRow[]; series: Series[] }) {
  const fmt = format ?? plain;
  const ser = series.slice(0, 4);
  const inside = (color: string) => (p: any) => {
    const v = Number(p.value), w = Number(p.width), text = fmt(v);
    if (!v || w < text.length * 12 + 8) return null;
    return <text className="on-bar" x={Number(p.x) + w / 2} y={Number(p.y) + Number(p.height) / 2} dy="0.35em" textAnchor="middle" fill={color}>{text}</text>;
  };
  return (
    <Frame title={title} summary={summary} height={rows.length * 56 + 24} series={ser} rows={rows} format={fmt}>
      <BarChart layout="vertical" data={rows} margin={{ top: 4, right: 16, bottom: 4, left: 8 }} barCategoryGap={12}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="name" width="auto" tick={TICK} tickLine={false} />
        {ser.map((s, i) => (
          <Bar key={s.key} dataKey={s.key} stackId="stack" fill={PALETTE[i]} isAnimationActive={false}>
            <LabelList dataKey={s.key} content={inside(ON_BAR[i])} />
          </Bar>
        ))}
      </BarChart>
    </Frame>
  );
}

/** Lines over time or order: rows are the x positions (name = the tick text). The last point of each line, and every point of a single short line, is labelled. */
export function LineChartBox({ title, summary, rows, series, format }: Common & { rows: ChartRow[]; series: Series[] }) {
  const fmt = format ?? plain;
  const ser = series.slice(0, 4);
  const all = ser.length === 1 && rows.length <= 12;
  const label = (p: any) => (all || p.index === rows.length - 1) && p.value != null
    ? <text className="on-bar" x={Number(p.x)} y={Number(p.y)} dy="-0.8em" textAnchor="middle" style={{ fill: "var(--fg)" }}>{fmt(Number(p.value))}</text>
    : null;
  return (
    <Frame title={title} summary={summary} height={300} series={ser} rows={rows} format={fmt}>
      <LineChart data={rows} margin={{ top: 28, right: 32, bottom: 4, left: 8 }}>
        <XAxis dataKey="name" tick={TICK} tickLine={false} height="auto" padding={{ left: 24, right: 24 }} />
        <YAxis tick={TICK} tickLine={false} width="auto" tickFormatter={(v: unknown) => fmt(Number(v))} />
        {ser.map((s, i) => (
          <Line key={s.key} dataKey={s.key} type="linear" stroke={PALETTE[i]} strokeWidth={3} strokeDasharray={DASH[i]} dot={{ r: 4, fill: PALETTE[i] }} isAnimationActive={false}>
            <LabelList dataKey={s.key} content={label} />
          </Line>
        ))}
      </LineChart>
    </Frame>
  );
}
