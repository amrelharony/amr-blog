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
      <div data-amr-network="community" suppressHydrationWarning />
      <Script src="/amr-network.js" strategy="afterInteractive" />
      <CommunityNav key={pathname} pathname={pathname} />
    </>
  );
}
