import type { ReactNode } from "react";
import type { BadgeKind } from "@/lib/labels";

/** A status as a shape plus a word, never colour alone: ok = filled circle, warn = triangle, bad = square, wait = ring, idle = dash. */
export function StatusBadge({ kind, children }: { kind: BadgeKind; children: ReactNode }) {
  return <span className={`badge badge-${kind}`}>{children}</span>;
}
