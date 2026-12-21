"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { usePathname } from "next/navigation";
import ThemeToggle from "./ThemeToggle";
import WeatherWidget from "./WeatherWidget";
import AudioToggle from "./AudioToggle";
import CommandPalette from "./CommandPalette";

const sections = [
  ["/", "Articles"],
  ["/thoughts", "Thoughts"],
  ["/series", "Series"],
  ["/library", "Library"],
] as const;

function CommunityNav({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <nav className="fb-nav" aria-label="Fintech Bilinguals">
      <div className="fb-links">
        {sections.map(([href, label]) => (
          <Link key={href} href={href === "/" && pathname === "/" ? "#articles" : href}
            aria-current={pathname === href ? "page" : undefined}>{label}</Link>
        ))}
      </div>
      <div className="fb-discover" ref={menu} onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}>
        <button type="button" className="fb-menu-toggle" ref={toggle} onClick={() => setOpen(!open)}
          aria-expanded={open} aria-controls="fb-more">
          More <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3 6 5 5 5-5" stroke="currentColor" strokeWidth="1.7" /></svg>
        </button>
        <div id="fb-more" hidden={!open} onClick={(event) => {
          if ((event.target as Element).closest("a")) setOpen(false);
        }}>
          <Link className="fb-compact" href="/series">Series</Link>
          <Link className="fb-compact" href="/library">Library</Link>
          <Link href="/#podcast">Podcast</Link>
          <Link href="/tags">Topics</Link>
          <Link href="/#trending">Most read</Link>
          <Link href="/archive">Archive</Link>
          <Link href="/search">Full search</Link>
          <a href="/feed.xml">RSS feed</a>
          <div className="fb-prefs">
            <WeatherWidget />
            <AudioToggle />
          </div>
        </div>
      </div>
      <CommandPalette />
    </nav>
  );
}

export default function SiteControls() {
  const pathname = usePathname();
  if (/^\/(admin|auth|review)(\/|$)/.test(pathname)) {
    return (
      <div className="site-controls">
        <CommandPalette />
        <WeatherWidget />
        <AudioToggle />
        <ThemeToggle />
      </div>
    );
  }
  return (
    <>
      <div data-amr-network="community" suppressHydrationWarning>
        <div className="ae-bar ae-start">
          <a className="ae-brand" href="https://amrelharony.com/" aria-label="Amr Elharony home"><svg className="ae-sign" width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true"><path fill="currentColor" d="M2 6c6.4-.5 10.1.3 14.6 3.3v22C12 28.8 8.2 28 2 28.7z"/><path fill="var(--ae-accent)" d="M19.4 9.3C24 6.3 28 5.5 34 6v22.7c-6.1-.7-10 .1-14.6 2.6z"/><path d="M25.5 4.5 30 3v13l-2.3-1.6-2.2 2.8z" fill="var(--ae-gold)"/></svg><span>Amr Elharony</span></a>
          <nav className="ae-links" aria-label="Amr Elharony sites">
              <a href="https://amrelharony.com/">Portfolio</a>
              <a href="https://bilingualexecutive.amrelharony.com/">Book series</a>
              <a href="https://agile.amrelharony.com/">Agile Toolkit</a>
              <a href="https://fintechbilinguals.amrelharony.com/" aria-current="true">Fintech Bilinguals</a>
          </nav>
          <details className="ae-quick">
            <summary><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M3 12h18M12 3c-5 4-5 14 0 18 5-4 5-14 0-18"/></svg>Sites</summary>
            <nav aria-label="Amr Elharony sites">
              <a href="https://amrelharony.com/">Portfolio</a>
              <a href="https://bilingualexecutive.amrelharony.com/">Book series</a>
              <a href="https://agile.amrelharony.com/">Agile Toolkit</a>
              <a href="https://fintechbilinguals.amrelharony.com/" aria-current="true">Fintech Bilinguals</a>
            </nav>
          </details>
        </div>
      </div>
      <Script src="/amr-network.js" strategy="afterInteractive" />
      <CommunityNav key={pathname} pathname={pathname} />
    </>
  );
}
