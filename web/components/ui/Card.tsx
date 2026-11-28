import type { ReactNode } from "react";

/** A bordered block with 20px padding and an optional heading. The old `.card` class gives the same look. */
export function Card({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={className ? `card ${className}` : "card"}>
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}
