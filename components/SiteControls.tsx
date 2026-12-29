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
          <Link href="/podcast">Podcast</Link>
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
  const ar = pathname.startsWith("/ar/");
  if (/^\/admin(\/|$)/.test(pathname)) return null; // the console has its own menu and finder
  if (/^\/(auth|review)(\/|$)/.test(pathname)) {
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
      <div data-amr-network="community" key={ar ? "ar" : "en"} lang={ar ? "ar" : "en"} suppressHydrationWarning>
        <div className="ae-bar ae-start">
          <a className="ae-brand" href={ar ? "https://amrelharony.com/ar" : "https://amrelharony.com/"} aria-label={ar ? "عمرو الحاروني" : "Amr Elharony home"}>
            <svg className="ae-sign" width="36" height="36" viewBox="0 0 150 150" aria-hidden="true">
              <rect width="150" height="150" rx="24" fill="var(--ae-ink,#fff)"/>
              <path fill="var(--ae-paper,#000)" transform="translate(69.997441 127.439649)" d="M5.09375 -110.203125L37.546875 -116.1875L37.59375 -99.8125L21.765625 -96.890625L22.078125 -67.28125L36.40625 -69.921875L36.46875 -53.546875L22.125 -50.90625L22.4375 -20.515625L39.046875 -23.59375L39.25 -7.234375L6.03125 -1.109375ZM5.09375 -110.203125"/>
              <path fill="#ffc509" stroke="#754d00" strokeWidth="2" transform="translate(33.244912 141.0475)" d="M17.203125 -121.015625L41.8125 -125.171875L54.953125 -9.28125L37.234375 -6.28125L35.015625 -29.53125L21.390625 -27.234375L19.203125 -3.234375L0.8125 -0.140625ZM33.578125 -47.015625L30 -85.203125C29.695312 -88.972656 29.488281 -92.34375 29.375 -95.3125C29.269531 -98.28125 29.226562 -101.0625 29.25 -103.65625L28.578125 -103.546875C28.460938 -100.929688 28.265625 -98.109375 27.984375 -95.078125C27.710938 -92.046875 27.398438 -88.585938 27.046875 -84.703125L23.25 -45.265625ZM33.578125 -47.015625"/>
            </svg>
            <span>{ar ? "عمرو الحاروني" : "Amr Elharony"}</span></a>
          <nav className="ae-links" aria-label={ar ? "مواقع عمرو الحاروني" : "Amr Elharony sites"}>
              <a href={ar ? "https://amrelharony.com/ar" : "https://amrelharony.com/"}>{ar ? "الملف الشخصي" : "Portfolio"}</a>
              <a href="https://bilingualexecutive.amrelharony.com/">{ar ? "سلسلة الكتب" : "Book series"}</a>
              <a href="https://agile.amrelharony.com/">{ar ? "أدوات أجايل" : "Agile Toolkit"}</a>
              <a href="https://fintechbilinguals.amrelharony.com/" aria-current="true">{ar ? "فنتك بايلينجوالز" : "Fintech Bilinguals"}</a>
          </nav>
          <details className="ae-quick">
            <summary><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M3 12h18M12 3c-5 4-5 14 0 18 5-4 5-14 0-18"/></svg>{ar ? "المواقع" : "Sites"}</summary>
            <nav aria-label={ar ? "مواقع عمرو الحاروني" : "Amr Elharony sites"}>
              <a href={ar ? "https://amrelharony.com/ar" : "https://amrelharony.com/"}>{ar ? "الملف الشخصي" : "Portfolio"}</a>
              <a href="https://bilingualexecutive.amrelharony.com/">{ar ? "سلسلة الكتب" : "Book series"}</a>
              <a href="https://agile.amrelharony.com/">{ar ? "أدوات أجايل" : "Agile Toolkit"}</a>
              <a href="https://fintechbilinguals.amrelharony.com/" aria-current="true">{ar ? "فنتك بايلينجوالز" : "Fintech Bilinguals"}</a>
            </nav>
          </details>
        </div>
      </div>
      <Script src="/amr-network.js" strategy="afterInteractive" />
      {ar ? <nav className="fb-nav fb-arabic" aria-label="تصفّح الموقع">
        <Link href="/" hrefLang="en">المقالات</Link>
        <Link href="/podcast" hrefLang="en">البودكاست</Link>
        <a href="https://amrelharony.com/ar#speaking">اللقاءات</a>
        <a href="https://amrelharony.com/ar#invite">تواصل</a>
      </nav> : <CommunityNav key={pathname} pathname={pathname} />}
    </>
  );
}
