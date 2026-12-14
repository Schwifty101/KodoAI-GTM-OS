"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { DisplaySettings } from "./DisplaySettings";

const GROUPS = [
  { id: "pipeline", label: "Pipeline", links: [["/", "Home"], ["/leads", "Leads"], ["/review", "Review leads"], ["/drafts", "Drafts"], ["/send", "Send"], ["/replies", "Replies"]] },
  { id: "operate", label: "Operate", links: [["/scrape", "Scraping"], ["/batches", "Batches"], ["/sheet", "Google Sheet"], ["/outreach", "Outreach"], ["/metrics", "Metrics"], ["/settings", "Settings"]] },
];

/** Left sidebar on wide screens, a Menu button over a top bar below 900px (see globals.css). The current page is bold with a bar at its left edge and aria-current. */
export function AppNav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]); // a tap on a link closes the small-screen menu
  const here = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));
  return (
    <nav className="appnav" aria-label="Main" data-open={open}>
      <div className="navbar">
        <span className="brand">GTM OS</span>
        <button type="button" className="navtoggle" aria-expanded={open} aria-controls="navpanel" onClick={() => setOpen(!open)}>{open ? "Close menu" : "Menu"}</button>
      </div>
      <div className="navpanel" id="navpanel">
        {GROUPS.map((g) => (
          <div key={g.id}>
            <div className="navgroup" id={`nav-${g.id}`}>{g.label}</div>
            <ul aria-labelledby={`nav-${g.id}`}>
              {g.links.map(([href, text]) => (
                <li key={href}><Link href={href} aria-current={here(href) ? "page" : undefined}>{text}</Link></li>
              ))}
            </ul>
          </div>
        ))}
        <details className="display">
          <summary>Display</summary>
          <DisplaySettings />
        </details>
      </div>
    </nav>
  );
}
