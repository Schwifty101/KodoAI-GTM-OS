import type { ReactNode } from "react";

/** Collapsible block on the native <details>: keyboard and screen reader support for free. defaultOpen only sets the first state. */
export function Section({ title, count, defaultOpen = false, children }: { title: string; count?: number | string; defaultOpen?: boolean; children: ReactNode }) {
  return (
    <details className="section" open={defaultOpen}>
      <summary>
        <span>{title}</span>
        {count != null && <span className="section-count">{count}</span>}
      </summary>
      <div className="section-body">{children}</div>
    </details>
  );
}
