"use client";
import { useEffect, useRef, useState } from "react";

// Floating article toolbar — ported from initArticleToolbar/initReadingSettings in
// Js/blog-article.js: a bottom-right pill showing reading-time-left + a gear that
// opens Reading Settings (font size / theme / font), persisted to localStorage and
// applied to the article body.
const LS = "_lb_reading_prefs";
const SIZES: [string, string][] = [
  ["S", "15px"],
  ["M", "17px"],
  ["L", "19px"],
  ["XL", "21px"],
];
const THEMES: [string, string][] = [
  ["Site", ""],
  ["Dark", "dark"],
  ["Light", "light"],
  ["Sepia", "sepia"],
];
const FONTS: [string, string][] = [
  ["Serif", "'Source Serif 4',Georgia,serif"],
  ["Sans", "'Inter',sans-serif"],
  ["Mono", "'JetBrains Mono',monospace"],
];

interface Prefs {
  fontSize?: string;
  fontFamily?: string;
  theme?: string;
}
function getPrefs(): Prefs {
  try {
    return JSON.parse(localStorage.getItem(LS) || "{}");
  } catch {
    return {};
  }
}

function applyPrefs(p: Prefs) {
  const c = document.querySelector(".lb-content") as HTMLElement | null;
  if (c) {
    if (p.fontSize) c.style.fontSize = p.fontSize;
    if (p.fontFamily) c.style.fontFamily = p.fontFamily;
  }
  // The per-article theme is an *explicit* reader override. If none is set, leave the
  // global theme alone — otherwise mounting the toolbar would strip `light-mode` from
  // <html> and flip an auto/light-themed page to dark (ThemeManager won't restore it,
  // since its cached `last` value hasn't changed).
  const html = document.documentElement;
  if (!p.theme) {
    if (html.dataset.readerTheme) window.dispatchEvent(new Event("thememodechange"));
    return;
  }
  html.dataset.readerTheme = p.theme;
  html.dataset.amrTheme = p.theme === "dark" ? "dark" : "light";
  html.classList.remove("lb-sepia", "light-mode");
  if (p.theme === "sepia") html.classList.add("lb-sepia");
  else if (p.theme === "light") html.classList.add("light-mode");
  // p.theme === "dark" → keep light-mode removed (forces dark for this reader).
}

export default function ArticleToolbar({ minutes }: { minutes: number }) {
  const [minLeft, setMinLeft] = useState(minutes);
  const trigger = useRef<HTMLButtonElement>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [prefs, setPrefs] = useState<Prefs>({});
  // Whether we've written a per-article theme override onto <html>. This client
  // component unmounts on navigation away from the article; if we applied an
  // override we must undo it, or the whole site stays stuck on the reader's
  // article theme (e.g. "Light" at night) on every subsequent page.
  const overrodeTheme = useRef(false);

  useEffect(() => {
    const p = getPrefs();
    setPrefs(p);
    applyPrefs(p);
    if (p.theme) overrodeTheme.current = true;
    // A deliberate site theme selection exits the reading-only override.
    const resetReader = () => {
      if (!overrodeTheme.current) return;
      const next = getPrefs();
      delete next.theme;
      try { localStorage.setItem(LS, JSON.stringify(next)); } catch {}
      overrodeTheme.current = false;
      setPrefs(next);
    };
    window.addEventListener("thememodechange", resetReader);
    return () => {
      window.removeEventListener("thememodechange", resetReader);
      if (!overrodeTheme.current) return;
      // Restore the global theme: drop the sepia override and let ThemeManager
      // re-assert light-mode for the current mode (same ritual as applyMode).
      document.documentElement.classList.remove("lb-sepia");
      window.dispatchEvent(new Event("thememodechange"));
    };
  }, []);

  useEffect(() => {
    const article = document.querySelector(".lb-article") as HTMLElement | null;
    let raf = false;
    const onScroll = () => {
      if (raf) return;
      raf = true;
      requestAnimationFrame(() => {
        raf = false;
        if (!article) return;
        const total = article.offsetHeight - window.innerHeight;
        if (total <= 0) return;
        const pct = Math.max(0, Math.min(100, (-article.getBoundingClientRect().top / total) * 100));
        setMinLeft(Math.max(0, Math.ceil(minutes * (1 - pct / 100))));
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [minutes]);

  // Close on outside click or Escape.
  useEffect(() => {
    if (!panelOpen) return;
    const h = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest(".lb-article-toolbar, .lb-tools-menu, .lb-reading-panel")) return;
      setPanelOpen(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setPanelOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("click", h);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("click", h);
      document.removeEventListener("keydown", key);
    };
  }, [panelOpen]);

  const update = (patch: Prefs) => {
    const np = { ...getPrefs(), ...patch };
    try {
      localStorage.setItem(LS, JSON.stringify(np));
    } catch {}
    setPrefs(np);
    applyPrefs(np);
    if (np.theme) overrodeTheme.current = true;
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="lb-article-toolbar"
        title="Reading settings"
        aria-expanded={panelOpen}
        aria-controls={panelOpen ? "reading-options" : undefined}
        aria-label={`Reading settings, ${minLeft > 0 ? minLeft + " minutes left" : "done reading"}`}
        onClick={() => setPanelOpen(!panelOpen)}
      >
        <span aria-hidden="true">Aa</span>
        <span className="lb-toolbar-progress">{minLeft > 0 ? `${minLeft} min left` : "Done reading"}</span>
      </button>

      {panelOpen && (
        <div className="lb-reading-panel show" id="reading-options" role="region" aria-label="Reading settings">
          <div className="lb-reading-panel-header">
            <span className="lb-reading-panel-title">Reading settings</span>
            <button className="lb-reading-panel-close" aria-label="Close reading settings" onClick={() => {
              setPanelOpen(false);
              trigger.current?.focus();
            }}>×</button>
          </div>
          <div className="lb-reading-option">
            <div className="lb-reading-option-label">Font Size</div>
            <div className="lb-reading-options">
              {SIZES.map(([l, v]) => (
                <button key={v} aria-pressed={(prefs.fontSize ?? "17px") === v} className="lb-reading-opt" onClick={() => update({ fontSize: v })}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="lb-reading-option">
            <div className="lb-reading-option-label">Theme</div>
            <div className="lb-reading-options">
              {THEMES.map(([l, v]) => (
                <button key={v} aria-pressed={(prefs.theme ?? "") === v} className="lb-reading-opt" onClick={() => update({ theme: v })}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="lb-reading-option">
            <div className="lb-reading-option-label">Font</div>
            <div className="lb-reading-options">
              {FONTS.map(([l, v]) => (
                <button key={v} aria-pressed={(prefs.fontFamily ?? FONTS[0][1]) === v} className="lb-reading-opt" onClick={() => update({ fontFamily: v })}>
                  {l}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
