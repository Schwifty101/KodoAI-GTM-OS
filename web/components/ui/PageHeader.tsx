import type { ReactNode } from "react";
import Link from "next/link";

/** Top of every page: what this is and what state it is in (one plain sentence), plus an optional next-action link. */
export function PageHeader({ title, summary, next }: { title: string; summary: ReactNode; next?: { href: string; label: string } }) {
  return (
    <header className="page-header">
      <h1>{title}</h1>
      <p className="summary">{summary}</p>
      {next && <Link className="next" href={next.href}>{next.label}</Link>}
    </header>
  );
}
