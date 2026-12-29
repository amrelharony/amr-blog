"use client";
import { useEffect } from "react";
import { tell } from "@/lib/companion/signals";
import type { SearchResponse } from "@/lib/search";

/** Lets Amr look along with a search, and speak up when it finds nothing. */
export function useTellSearch(q: string, res: SearchResponse | null) {
  const query = q.trim();
  useEffect(() => {
    if (query.length < 2) return;
    // Words come one letter at a time. Wait until the typing stops.
    const timer = window.setTimeout(() => tell({ type: "searching" }), 500);
    return () => window.clearTimeout(timer);
  }, [query]);
  useEffect(() => {
    if (!res || query.length < 3) return;
    let gone = false;
    const timer = window.setTimeout(async () => {
      const hits = (res.guides?.length ?? 0) + res.articles.length + res.thoughts.length + res.tags.length;
      // Where no article helps, the glossary may.
      const [term] = hits ? [] : await import("@/lib/reader/terms").then(({ termsIn }) => termsIn(query, true), () => []);
      if (!gone) tell({ type: "searched", query, hits, term: term && { id: term.id, name: term.name } });
    }, 1600);
    return () => {
      gone = true;
      window.clearTimeout(timer);
    };
  }, [query, res]);
}
