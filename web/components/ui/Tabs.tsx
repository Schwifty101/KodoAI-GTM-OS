"use client";

import { useId, type KeyboardEvent, type ReactNode } from "react";

export type TabItem = { id: string; label: string; count?: number };

/** Controlled tabs. Arrow keys, Home and End move between tabs. `children` is the panel for the selected tab (one shared table is fine). */
export function Tabs({ tabs, value, onChange, label, children }: { tabs: TabItem[]; value: string; onChange: (id: string) => void; label: string; children?: ReactNode }) {
  const uid = useId();
  const tabId = (id: string) => `${uid}-tab-${id}`;
  const move = (e: KeyboardEvent) => {
    const at = tabs.findIndex((t) => t.id === value);
    const to = e.key === "ArrowRight" ? (at + 1) % tabs.length : e.key === "ArrowLeft" ? (at - 1 + tabs.length) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    onChange(tabs[to].id);
    document.getElementById(tabId(tabs[to].id))?.focus();
  };
  return (
    <>
      <div className="tabs-list" role="tablist" aria-label={label} onKeyDown={move}>
        {tabs.map((t) => (
          <button
            key={t.id} id={tabId(t.id)} type="button" role="tab" className="tab" aria-selected={t.id === value} aria-controls={`${uid}-panel`}
            tabIndex={t.id === value ? 0 : -1} onClick={() => onChange(t.id)}
          >
            {t.label}{t.count != null && <span className="tab-count">{t.count}</span>}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${uid}-panel`} aria-labelledby={tabId(value)}>{children}</div>
    </>
  );
}
