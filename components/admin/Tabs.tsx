"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";

/** Tabs with their numbers. On a phone they run past the edge, so the open one is brought into sight. */
export default function Tabs({ label, open, tabs }: { label: string; open: string; tabs: { key: string; label: string; count: number; href: string }[] }) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = nav.current, tab = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && tab) row.scrollLeft += tab.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - tab.offsetWidth) / 2;
  }, [open]);
  return (
    <nav className="adm-tabs" aria-label={label} ref={nav}>
      {tabs.map((t) => <Link key={t.key} href={t.href} scroll={false} aria-current={t.key === open ? "page" : undefined}>{t.label}<small>{t.count}</small></Link>)}
    </nav>
  );
}
