"use client";
import { useEffect, useRef, useState } from "react";
import type { SearchResponse } from "@/lib/search";

// Shared debounced /api/search fetch used by FeedSearch and CommandPalette:
// per-keystroke debounce, abort of the in-flight request, min-length gate,
// and abort on unmount. Report failures separately from empty results.
export const MIN_SEARCH_QUERY = 2;

export function useSearch(
  q: string,
  {
    enabled = true,
    delayMs = 300,
    extraQuery = "",
  }: {
    enabled?: boolean;
    delayMs?: number;
    /** Pre-serialized extra params, e.g. "&category=Fintech" (used by /search). */
    extraQuery?: string;
  } = {},
) {
  const [res, setRes] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const ctrl = useRef<AbortController | null>(null);

  useEffect(() => {
    const query = q.trim();
    ctrl.current?.abort();
    setFailed(false);
    if (!enabled || query.length < MIN_SEARCH_QUERY) {
      // Kill any in-flight request so a late response can't repopulate res
      // after the caller cleared or closed.
      ctrl.current?.abort();
      setRes(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      ctrl.current?.abort();
      const ac = new AbortController();
      ctrl.current = ac;
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(query)}${extraQuery}`, {
          signal: ac.signal,
        });
        if (!r.ok) throw new Error(`search HTTP ${r.status}`);
        const data = (await r.json()) as SearchResponse;
        if (!ac.signal.aborted) {
          setRes(data);
          setLoading(false);
        }
      } catch {
        if (ac.signal.aborted) return;
        setLoading(false);
        // Drop the previous query's results so a failed fetch can't leave stale
        // hits on screen (with highlights recomputed for the new, un-searched terms).
        setRes(null);
        setFailed(true);
      }
    }, delayMs);
    return () => clearTimeout(t);
  }, [q, enabled, delayMs, attempt, extraQuery]);

  // Abort any in-flight request when the consumer unmounts.
  useEffect(() => {
    const ref = ctrl;
    return () => ref.current?.abort();
  }, []);

  return { res, loading, failed, retry: () => setAttempt((n) => n + 1), abort: () => ctrl.current?.abort() };
}
