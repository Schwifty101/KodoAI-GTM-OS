"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

/** Right-hand panel on the native <dialog>: focus stays inside, Escape and a click on the dim area close it. Children mount only while open. */
export function Drawer({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref} className="drawer" aria-labelledby={titleId}
      onClose={() => open && onClose()} // fires on Escape; when the parent closed it, open is already false
      onClick={(e) => e.target === e.currentTarget && onClose()} // a click on the dim area lands on the dialog itself
    >
      <div className="drawer-head">
        <h2 id={titleId}>{title}</h2>
        <button type="button" onClick={onClose}>Close</button>
      </div>
      {open && <div className="drawer-body">{children}</div>}
    </dialog>
  );
}
