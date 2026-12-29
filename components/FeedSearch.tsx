"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { fmtDate } from "@/lib/format";
import { highlight } from "@/lib/highlight";
import { dispatchFeedSearching } from "@/lib/feed-events";
import { queryTerms } from "@/lib/search";
import { MIN_SEARCH_QUERY, useSearch } from "@/lib/use-search";
import { useTellSearch } from "./useTellSearch";
import Engraving from "./Engraving";

function showInAddress(words: string) {
  const url = new URL(window.location.href);
  if (words.trim()) url.searchParams.set("q", words.trim());
  else url.searchParams.delete("q");
  if (url.href !== window.location.href) window.history.replaceState(null, "", url);
}

// Wires the homepage search box to the /api/search full-text endpoint. The
// feed (hero + cards) is static server markup, so — like FeedAnimations /
// ArticleExtras — this client layer enhances the existing DOM: it hides
// #lbGrid while a server search is active and portals a results panel in
// after the search bar. If the endpoint is unreachable it degrades to the
// original in-place DOM filter over the rendered cards.
export default function FeedSearch() {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [wrap, setWrap] = useState<HTMLElement | null>(null);
  const [q, setQ] = useState("");
  const composing = useRef(false);

  const { res, loading, failed: fallback, retry, abort } = useSearch(q);
  useTellSearch(q, res);
  const active = !fallback && q.trim().length >= MIN_SEARCH_QUERY;

  // Attach to the server-rendered input and create the results host node.
  useEffect(() => {
    const input = document.querySelector<HTMLInputElement>(".lb-search-bar");
    const wrapEl = document.querySelector<HTMLElement>(".lb-search-wrap");
    const grid = document.querySelector<HTMLElement>("#lbGrid");
    if (!input || !wrapEl || !grid) return;

    const hostEl = document.createElement("div");
    hostEl.className = "lb-search-results-host";
    wrapEl.insertAdjacentElement("afterend", hostEl);
    setHost(hostEl);
    setWrap(wrapEl);

    // The words are in the address too, so that Back from a result finds them again.
    const search = (words: string) => {
      setQ(words);
      showInAddress(words);
    };
    // What was typed before this script arrived, or what the address asks for.
    if (!input.value) input.value = new URLSearchParams(window.location.search).get("q") ?? "";
    if (input.value) search(input.value);

    const onInput = () => {
      if (!composing.current) search(input.value);
    };
    const onCompStart = () => {
      composing.current = true;
    };
    const onCompEnd = () => {
      composing.current = false;
      search(input.value);
    };
    const latest = document.querySelector<HTMLAnchorElement>('#articles a[href="#lbGrid"]');
    const reset = () => {
      input.value = "";
      search("");
    };
    latest?.addEventListener("click", reset);
    // Android Chrome can leave the layout viewport unchanged when the keyboard
    // covers the input. Measure the visible area after focus and keyboard resize.
    const viewport = window.visualViewport;
    let revealFrame = 0;
    const revealSearch = () => {
      cancelAnimationFrame(revealFrame);
      revealFrame = requestAnimationFrame(() => {
        if (document.activeElement !== input || !window.matchMedia("(pointer: coarse)").matches) return;
        const rect = input.getBoundingClientRect();
        const height = viewport?.height ?? window.innerHeight;
        const top = viewport?.offsetTop ?? 0;
        if (rect.top >= top && rect.bottom <= top + height - Math.min(148, height / 2)) return;
        window.scrollBy({ top: rect.top - top - 16, behavior: "instant" });
      });
    };
    input.addEventListener("focus", revealSearch);
    viewport?.addEventListener("resize", revealSearch);
    input.addEventListener("input", onInput);
    input.addEventListener("compositionstart", onCompStart);
    input.addEventListener("compositionend", onCompEnd);
    return () => {
      latest?.removeEventListener("click", reset);
      cancelAnimationFrame(revealFrame);
      viewport?.removeEventListener("resize", revealSearch);
      input.removeEventListener("focus", revealSearch);
      input.removeEventListener("input", onInput);
      input.removeEventListener("compositionstart", onCompStart);
      input.removeEventListener("compositionend", onCompEnd);
      hostEl.remove();
    };
  }, []);

  // Hide the static grid while server results are shown.
  useEffect(() => {
    const grid = document.querySelector<HTMLElement>("#lbGrid");
    if (!grid) return;
    grid.style.display = active ? "none" : "";
    return () => {
      grid.style.display = "";
    };
  }, [active]);

  // Tell FeedLoadMore a search is underway — in either mode. (In server mode
  // the hidden grid hides the button anyway; in fallback mode the grid stays
  // visible, so the button hides itself on this event.)
  const querying = q.trim().length >= MIN_SEARCH_QUERY;
  useEffect(() => {
    dispatchFeedSearching(querying);
    return () => dispatchFeedSearching(false);
  }, [querying]);

  // Degraded path: the original in-place DOM filter. Items are re-collected
  // on every keystroke so cards appended by FeedLoadMore are covered too.
  useEffect(() => {
    if (!fallback) return;
    const grid = document.querySelector<HTMLElement>("#lbGrid");
    if (!grid) return;
    const query = q.trim().toLowerCase();
    const items = Array.from(grid.querySelectorAll<HTMLElement>(".lb-hero, .lb-card-v2"));
    let shown = 0;
    for (const el of items) {
      const match = !query || (el.textContent || "").toLowerCase().includes(query);
      el.style.display = match ? "" : "none";
      if (match) shown++;
    }
    let empty = grid.querySelector<HTMLElement>(".lb-search-empty");
    if (query && shown === 0) {
      if (!empty) {
        empty = document.createElement("div");
        empty.className = "lb-empty lb-search-empty";
        empty.setAttribute("role", "status");
        empty.textContent = "No matches in the loaded articles.";
        grid.appendChild(empty);
      }
    } else {
      empty?.remove();
    }
    return () => {
      for (const el of items) el.style.display = "";
      grid.querySelector(".lb-search-empty")?.remove();
    };
  }, [fallback, q]);

  const clear = () => {
    const input = document.querySelector<HTMLInputElement>(".lb-search-bar");
    if (input) {
      input.value = "";
      input.focus();
    }
    abort();
    setQ("");
    showInAddress("");
  };

  const terms = useMemo(() => queryTerms(q.trim()), [q]);
  const noHits =
    res && !res.guides?.length && res.articles.length === 0 && res.thoughts.length === 0 && res.tags.length === 0;

  return (
    <>
      {wrap &&
        q.length > 0 &&
        createPortal(
          <button className="lb-search-clear" onClick={clear} aria-label="Clear search">
            CLEAR
          </button>,
          wrap,
        )}
      {host && fallback && createPortal(
        <div className="lb-local-search" role="status">
          Full search is unavailable. Showing matches from loaded articles only.{" "}
          <button type="button" onClick={retry}>Retry full search</button>
        </div>,
        host,
      )}
      {host &&
        active &&
        createPortal(
          <div className="lb-search-results" role="region" aria-label="Search results" aria-live="polite">
            {loading && !res && <div className="lb-sr-status">SEARCHING…</div>}
            {!!res?.guides?.length && (
              <div className="lb-sr-group">
                <div className="lb-sr-label">EPISODES &amp; CASES</div>
                {res.guides.map(g => (
                  <Link key={g.href} className="lb-search-result" href={g.href} lang={g.lang} dir={g.lang === "ar" ? "rtl" : "ltr"}>
                    <div className="lb-sr-title">{g.title}</div>
                    <div className="lb-sr-snippet">{g.detail}</div>
                  </Link>
                ))}
              </div>
            )}
            {res && res.articles.length > 0 && (
              <div className="lb-sr-group">
                <div className="lb-sr-label">ARTICLES</div>
                {res.articles.map((a) => (
                  <Link key={a.slug} className="lb-search-result" href={`/p/${a.slug}`}>
                    <div className="lb-sr-title">{highlight(a.title, terms)}</div>
                    {(a.snippet || a.excerpt) && (
                      <div className="lb-sr-snippet">{highlight(a.snippet || a.excerpt, terms)}</div>
                    )}
                    <div className="lb-sr-meta">
                      <span>{fmtDate(a.created_at)}</span>
                      <span>👁 {a.views}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
            {res && res.thoughts.length > 0 && (
              <div className="lb-sr-group">
                <div className="lb-sr-label">THOUGHTS</div>
                {res.thoughts.map((t) => (
                  <Link key={t.id} className="lb-search-result" href={`/thoughts#note-${t.id}`}>
                    <div className="lb-sr-snippet">{highlight(t.snippet, terms)}</div>
                    <div className="lb-sr-meta">
                      <span>{fmtDate(t.created_at)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
            {res && res.tags.length > 0 && (
              <div className="lb-sr-group">
                <div className="lb-sr-label">TAGS</div>
                <div className="lb-sr-tags">
                  {res.tags.map((t) => (
                    <Link key={t} className="lb-tag-chip" href={`/tag/${encodeURIComponent(t)}`}>
                      {t}
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {noHits && (
              <div className="lb-empty" role="status">
                <Engraving className="fb-medallion" seed="lens" motif="lens" focus={0.5} />
                Nothing matches your search.
              </div>
            )}
          </div>,
          host,
        )}
    </>
  );
}
