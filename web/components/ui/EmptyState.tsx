import type { ReactNode } from "react";

/** Nothing here yet: one plain sentence that says why and what to do first, plus an optional link or button. */
export function EmptyState({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <p>{text}</p>
      {action}
    </div>
  );
}
