"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { haptic } from "@/lib/haptics";
import { highlight } from "@/lib/highlight";
import { type ThemeMode, THEME_ICONS, THEME_LABELS, applyMode, getMode } from "@/lib/theme";
import { queryTerms } from "@/lib/search";
import { MIN_SEARCH_QUERY, useSearch } from "@/lib/use-search";
import { CATEGORIES } from "@/lib/categories";
import type { ToolEvent } from "@/lib/companion/tools";
import { SEARCH } from "./CompanionBubble";
import ToolGuide, { type Guide } from "./ToolGuide";

// ⌘K / Ctrl+K command palette: quick navigation, theme switching, and
// full-text search (same /api/search endpoint as FeedSearch). Zero-dep,
// plain CSS (.cp-*), portaled to <body> so .site-controls' stacking
// context can't trap the fixed overlay.
type Action =
  | { kind: "push"; href: string }
  | { kind: "navigate"; href: string } // full navigation (non-HTML routes like RSS)
  | { kind: "theme"; mode: ThemeMode }
  | { kind: "chat" };

interface Item {
  id: string;
  icon: string;
  label: string;
  hint?: string;
  checked?: boolean;
  action: Action;
}

interface Section {
  label: string;
  items: Item[];
}

export default function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [mode, setModeState] = useState<ThemeMode>("auto");
  const [activeIdx, setActiveIdx] = useState(0);
  const [themed, setThemed] = useState<ThemeMode | null>(null);
  const guide = useRef<Guide>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);

  // Clears itself (and aborts in-flight fetches) when closed or below
  // min-length; static commands keep working if the endpoint errors.
  const { res, failed } = useSearch(query, { enabled: open, delayMs: 250 });

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActiveIdx(0);
    setThemed(null);
    haptic.menuClose();
    restoreFocus.current?.focus?.();
    restoreFocus.current = null;
  }, []);

  const toggle = useCallback(() => {
    if (open) {
      close();
    } else {
      restoreFocus.current = document.activeElement as HTMLElement | null;
      setModeState(getMode());
      setOpen(true);
      haptic.menuOpen();
    }
  }, [open, close]);

  // Global shortcut — allowed even while typing in other inputs (standard
  // palette behavior); everything else is scoped to the open overlay.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!document.querySelector("#amr-chat[open]")) toggle();
      }
    };
    // Amr's window has a button for it.
    const onSearch = () => { if (!open) toggle(); };
    document.addEventListener("keydown", onKey);
    window.addEventListener(SEARCH, onSearch);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener(SEARCH, onSearch);
    };
  }, [open, toggle]);

  // Focus the input and lock body scroll while open.
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const sections = useMemo<Section[]>(() => {
    const ql = query.trim().toLowerCase();
    const allCommands: Item[] = [
      { id: "nav-home", icon: "fa-house", label: "Home", action: { kind: "push", href: "/" } },
      { id: "nav-podcast", icon: "fa-podcast", label: "Podcast guests", action: { kind: "push", href: "/podcast" } },
      { id: "nav-case", icon: "fa-book-open", label: "Banking case", action: { kind: "push", href: "/review-capacity" } },
      { id: "nav-thoughts", icon: "fa-comment-dots", label: "Thoughts", action: { kind: "push", href: "/thoughts" } },
      { id: "nav-search", icon: "fa-magnifying-glass", label: "Search page", action: { kind: "push", href: "/search" } },
      { id: "nav-archive", icon: "fa-box-archive", label: "Archive", action: { kind: "push", href: "/archive" } },
      { id: "nav-tags", icon: "fa-tags", label: "Topics", action: { kind: "push", href: "/tags" } },
      { id: "nav-series", icon: "fa-layer-group", label: "Series", action: { kind: "push", href: "/series" } },
      { id: "nav-library", icon: "fa-book-bookmark", label: "Your library", action: { kind: "push", href: "/library" } },
      { id: "nav-rss", icon: "fa-rss", label: "RSS Feed", action: { kind: "navigate", href: "/feed.xml" } },
      {
        id: "chat",
        icon: "fa-comments",
        label: "Ask Amr",
        hint: "Terms, articles and questions about Amr",
        action: { kind: "chat" },
      },
      ...(["auto", "light", "dark"] as ThemeMode[]).map<Item>((m) => ({
        id: `theme-${m}`,
        icon: THEME_ICONS[m],
        label: THEME_LABELS[m],
        checked: mode === m,
        action: { kind: "theme", mode: m },
      })),
    ];
    const commands = allCommands.filter((c) => !ql || c.label.toLowerCase().includes(ql));

    const categoryItems: Item[] = CATEGORIES.map<Item>((c) => ({
      id: `cat-${c.slug}`,
      icon: c.icon,
      label: c.label,
      hint: c.blurb,
      action: { kind: "push", href: `/category/${c.slug}` },
    })).filter((c) => !ql || c.label.toLowerCase().includes(ql));

    const out: Section[] = [];
    if (res?.guides?.length) {
      out.push({
        label: "EPISODES & CASES",
        items: res.guides.map(g => ({
          id: g.href,
          icon: g.type === "episode" ? "fa-podcast" : "fa-book-open",
          label: g.title, hint: g.detail,
          action: { kind: "push", href: g.href },
        })),
      });
    }
    if (commands.length) out.push({ label: "COMMANDS", items: commands });
    if (categoryItems.length) out.push({ label: "CATEGORIES", items: categoryItems });
    if (res?.articles.length) {
      out.push({
        label: "ARTICLES",
        items: res.articles.map((a) => ({
          id: `article-${a.slug}`,
          icon: "fa-newspaper",
          label: a.title,
          hint: a.snippet || a.excerpt,
          action: { kind: "push", href: `/p/${a.slug}` },
        })),
      });
    }
    if (res?.thoughts.length) {
      out.push({
        label: "THOUGHTS",
        items: res.thoughts.map((t) => ({
          id: `thought-${t.id}`,
          icon: "fa-comment-dots",
          label: t.snippet,
          action: { kind: "push", href: `/thoughts#note-${t.id}` },
        })),
      });
    }
    if (res?.tags.length) {
      out.push({
        label: "TAGS",
        items: res.tags.map((t) => ({
          id: `tag-${t}`,
          icon: "fa-tag",
          label: t,
          action: { kind: "push", href: `/tag/${encodeURIComponent(t)}` },
        })),
      });
    }
    return out;
  }, [query, res, mode]);

  const flat = useMemo(() => sections.flatMap((s) => s.items), [sections]);
  // Flat index of each section's first item, so rows get stable global
  // indices without mutating a counter during render.
  const offsets = useMemo(() => {
    const out: number[] = [];
    let n = 0;
    for (const s of sections) {
      out.push(n);
      n += s.items.length;
    }
    return out;
  }, [sections]);

  // Clamp at render time so the active row stays valid as results change.
  const safeIdx = flat.length === 0 ? 0 : Math.min(activeIdx, flat.length - 1);

  // Keep the active row in view while arrowing.
  useEffect(() => {
    const row = listRef.current?.querySelector(`#cp-item-${safeIdx}`);
    row?.scrollIntoView({ block: "nearest" });
    if (row) guide.current?.look(row);
  }, [safeIdx]);

  const run = (item: Item) => {
    switch (item.action.kind) {
      case "push":
        close();
        router.push(item.action.href);
        break;
      case "navigate":
        close();
        window.location.assign(item.action.href);
        break;
      case "chat": {
        close();
        (window as Window & { _openMascotChat?: () => void })._openMascotChat?.();
        break;
      }
      case "theme": {
        const m = item.action.mode;
        applyMode(m); // shared persist + notify ritual (lib/theme.ts)
        setModeState(m);
        setThemed(m);
        haptic.toggle();
        break; // stays open so the change is visible
      }
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case "Escape":
        e.preventDefault();
        e.nativeEvent.stopImmediatePropagation();
        close();
        break;
      case "ArrowDown":
        e.preventDefault();
        if (flat.length) setActiveIdx((safeIdx + 1) % flat.length);
        break;
      case "ArrowUp":
        e.preventDefault();
        if (flat.length) setActiveIdx((safeIdx - 1 + flat.length) % flat.length);
        break;
      case "Home":
        e.preventDefault();
        setActiveIdx(0);
        break;
      case "End":
        e.preventDefault();
        if (flat.length) setActiveIdx(flat.length - 1);
        break;
      case "Enter":
        e.preventDefault();
        if (flat[safeIdx]) run(flat[safeIdx]);
        break;
      case "Tab":
        // Focus trap: the input is the only tab stop; arrows drive selection.
        e.preventDefault();
        break;
    }
  };

  const terms = useMemo(() => queryTerms(query.trim()), [query]);
  const searching = query.trim().length >= MIN_SEARCH_QUERY;
  const noHits = searching && res !== null && sections.length === 0;
  const event: ToolEvent | null = themed ? { tool: "palette", did: themed }
    : noHits ? { tool: "palette", did: "nothing" }
    : searching && (res?.articles.length || res?.guides?.length) ? { tool: "palette", did: "found" }
    : query.trim() ? { tool: "palette", did: "typing", query } : null;

  return (
    <>
      <button
        className="sc-btn"
        onClick={toggle}
        title="Quick actions and search (Ctrl K)"
        data-command-palette
        aria-label="Quick actions and search"
        aria-haspopup="dialog"
      >
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="3" y="3" width="7" height="7" rx="1.6" />
          <rect x="14" y="3" width="7" height="7" rx="1.6" />
          <rect x="3" y="14" width="7" height="7" rx="1.6" />
          <rect x="14" y="14" width="7" height="7" rx="1.6" />
        </svg>
        <span className="fb-search-label">Quick actions</span>
      </button>
      {open &&
        createPortal(
          <div className="cp-overlay" onClick={close}>
            <div className="cp-seat">
              <ToolGuide ref={guide} event={event} fit="peek" />
              <div
                className="cp-panel"
                role="dialog"
                aria-modal="true"
                aria-label="Command palette"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={onKeyDown}
              >
                <div className="cp-input-row">
                  <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
                  <input
                    ref={inputRef}
                    className="cp-input"
                    type="text"
                    placeholder="Search guests, cases or articles…"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setActiveIdx(0);
                      setThemed(null);
                    }}
                    role="combobox"
                    aria-expanded={flat.length > 0}
                    aria-controls="cp-list"
                    aria-activedescendant={flat.length ? `cp-item-${safeIdx}` : undefined}
                    aria-autocomplete="list"
                  />
                  <kbd className="cp-kbd">ESC</kbd>
                </div>
                <div className="cp-list" id="cp-list" role="listbox" ref={listRef}>
                  {sections.map((s, si) => (
                    <div key={s.label} role="presentation">
                      <div className="cp-label" role="presentation">
                        {s.label}
                      </div>
                      {s.items.map((item, ii) => {
                        const i = offsets[si] + ii;
                        return (
                          <div
                            key={item.id}
                            id={`cp-item-${i}`}
                            className={"cp-item" + (i === safeIdx ? " active" : "")}
                            role="option"
                            aria-selected={i === safeIdx}
                            // Not onMouseEnter: rows that scroll under a resting pointer would take the selection.
                            onMouseMove={(e) => { if (e.movementX || e.movementY) setActiveIdx(i); }}
                            onClick={() => run(item)}
                          >
                            <i className={`fa-solid ${item.icon}`} aria-hidden="true" />
                            <div className="cp-item-body">
                              <div className="cp-item-label">{highlight(item.label, terms)}</div>
                              {item.hint && (
                                <div className="cp-item-hint">{highlight(item.hint, terms)}</div>
                              )}
                            </div>
                            {item.checked && (
                              <i className="fa-solid fa-check cp-check" aria-hidden="true" />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                  {failed && <div className="cp-empty" role="status">Article search unavailable. Try again shortly.</div>}
                  {noHits && <div className="cp-empty">No matches. Try a different search.</div>}
                </div>
                <div className="cp-foot">
                  <span>
                    <kbd className="cp-kbd">↑↓</kbd> navigate
                  </span>
                  <span>
                    <kbd className="cp-kbd">↵</kbd> open
                  </span>
                  <span>
                    <kbd className="cp-kbd">⌘K</kbd> toggle
                  </span>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
