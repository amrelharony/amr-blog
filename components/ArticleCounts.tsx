"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";
import type { Article } from "@/lib/types";

type Counts = Pick<Article, "views" | "reactions">;
const CurrentCounts = createContext<Counts | null>(null);

export function useArticleCounts() {
  return useContext(CurrentCounts);
}

// The article keys this boundary by ID. Both ends of the page share one
// published-only read. Never increment a view here: ArticleEngagement already
// does so once per session. Keep the rendered fallback offline or on failure.
export function ArticleCounts({ articleId, children }: { articleId: string; children: ReactNode }) {
  const [counts, setCounts] = useState<Counts | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function read() {
      const { data, error } = await getBrowserClient()
        .from("longform_articles")
        .select("views,reactions")
        .eq("id", articleId)
        .eq("published", true)
        .abortSignal(signal)
        .maybeSingle();
      if (!signal.aborted && !error && data) setCounts(data as Counts);
    }
    void read().catch(() => { /* keep the cached counts */ });
    return () => controller.abort();
  }, [articleId]);

  return <CurrentCounts.Provider value={counts}>{children}</CurrentCounts.Provider>;
}

export function ArticleViews({ milestone }: { milestone: number }) {
  const exact = useArticleCounts()?.views;
  if (exact == null && !milestone) return null;
  const label = exact == null ? `${milestone}+ views` : `${exact} ${exact === 1 ? "view" : "views"}`;
  return <span aria-label={label}>👁 {label}</span>;
}
