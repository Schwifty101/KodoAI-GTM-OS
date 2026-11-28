"use client";

import { useEffect, useId, useState, type KeyboardEvent } from "react";

export type SelectOption = { value: string; label: string };

/** Searchable single select (ARIA combobox with a listbox). Click or type to open, type to filter, Up and Down to move, Enter to choose, Escape to close. Include an "All" option with value "" for a filter. */
export function SearchSelect({ options, value, onChange, label, placeholder = "Type to search" }: {
  options: SelectOption[]; value: string; onChange: (value: string) => void; label: string; placeholder?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState<string | null>(null); // null = show the chosen label, string = the owner is searching
  const [active, setActive] = useState(0);
  const chosen = options.find((o) => o.value === value);
  const q = (typed ?? "").trim().toLowerCase();
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  const optId = (i: number) => `${id}-opt-${i}`;

  useEffect(() => { if (open) document.getElementById(optId(active))?.scrollIntoView({ block: "nearest" }); }); // keep the active option in view

  const show = () => { if (!open) { setOpen(true); setActive(Math.max(0, options.findIndex((o) => o.value === value))); } };
  const close = () => { setOpen(false); setTyped(null); };
  const pick = (o: SelectOption) => { onChange(o.value); close(); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); if (open) setActive(Math.min(active + 1, shown.length - 1)); else show(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (open) setActive(Math.max(active - 1, 0)); else show(); }
    else if (e.key === "Enter" && open) { e.preventDefault(); if (shown[active]) pick(shown[active]); }
    else if (e.key === "Escape" && open) { e.preventDefault(); close(); }
  };

  return (
    <div className="field ss">
      <label className="field-label" htmlFor={`${id}-input`}>{label}</label>
      <div className="ss-box">
        <input
          id={`${id}-input`} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" autoComplete="off"
          aria-activedescendant={open && shown[active] ? optId(active) : undefined} placeholder={placeholder}
          value={typed ?? chosen?.label ?? ""} onChange={(e) => { setTyped(e.target.value); setActive(0); setOpen(true); }}
          onClick={show} onKeyDown={onKey} onBlur={close}
        />
        {open && (
          <ul className="ss-list" id={`${id}-list`} role="listbox" aria-label={label} onMouseDown={(e) => e.preventDefault() /* keep focus in the input so blur does not close first */}>
            {shown.length === 0 && <li className="ss-empty" role="option" aria-disabled="true" aria-selected="false">No match</li>}
            {shown.map((o, i) => (
              <li
                key={o.value} id={optId(i)} role="option" className="ss-opt" aria-selected={i === active} data-chosen={o.value === value}
                onClick={() => pick(o)}
              >
                {o.label}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
