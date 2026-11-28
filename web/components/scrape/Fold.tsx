"use client";

import { useState, type ReactNode } from "react";
import css from "./scrape.module.css";

/**
 * A collapsible row on the kit's Section look (same `section` classes), but its children mount only while it is open.
 * The Coverage list has about 1,300 tiles, so a closed state or metro must not build its tile table. `meta` goes on the right of the title.
 * defaultOpen only sets the first state: give the Fold a new `key` to reopen it from outside (the search box does).
 */
export function Fold({ title, meta, defaultOpen = false, children }: { title: string; meta?: ReactNode; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details className={`section ${css.fold}`} open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary><span>{title}</span>{meta && <span className={css.meta}>{meta}</span>}</summary>
      {open && <div className="section-body">{children}</div>}
    </details>
  );
}
