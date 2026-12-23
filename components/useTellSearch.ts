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
    const timer = window.setTimeout(() => tell({ type: "searched", query, hits: res.articles.length + res.thoughts.length + res.tags.length }), 1600);
    return () => window.clearTimeout(timer);
  }, [query, res]);
}
