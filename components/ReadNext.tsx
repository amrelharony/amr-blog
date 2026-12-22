"use client";

import Link from "next/link";
import { useCallback } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";
import type { Recommendation } from "@/lib/recommendations";
import Engraving from "./Engraving";
import { useNearSection } from "./useNearSection";

// Titles, links, dates and the top excerpt are still server-rendered. Load
// only the five exact counts, once, when the reader approaches this section.
export default function ReadNext({ first, related }: {
  first: Recommendation;
  related: Recommendation[];
}) {
  const readCounts = useCallback(async (signal: AbortSignal) => {
    const { data, error } = await getBrowserClient()
      .from("longform_articles")
      .select("id,views")
      .eq("published", true)
      .in("id", [first.id, ...related.map(r => r.id)])
      .abortSignal(signal);
    if (error) throw error;
    const rows = (data ?? []) as { id: string; views: number }[];
    return new Map(rows.map(row => [row.id, row.views]));
  }, [first, related]);
  const [target, counts] = useNearSection(readCounts);

  function views(item: Recommendation) {
    const exact = counts?.get(item.id);
    const value = exact ?? item.milestone;
    return value > 0 ? <span>👁 {value}{exact == null ? "+" : ""}</span> : null;
  }

  return (
    <>
      <div ref={target} className="lb-read-next lb-reveal">
        <div className="lb-read-next-label">READ NEXT</div>
        <Link className="lb-read-next-card" prefetch={false} href={`/p/${first.slug}`}>
          <Engraving seed={first.slug} travels />
          <div className="lb-read-next-body">
            <div className="lb-read-next-title">{first.title}</div>
            {first.excerpt && <p className="lb-read-next-excerpt">{first.excerpt}</p>}
            <div className="lb-read-next-meta">
              <span>{first.date}</span>
              {views(first)}
              <span className="lb-read-next-cta">
                Continue reading <i className="fa-solid fa-arrow-right" aria-hidden="true" />
              </span>
            </div>
          </div>
        </Link>
      </div>
      {related.length > 0 && (
        <div className="lb-related">
          <div className="lb-related-title">RELATED ARTICLES</div>
          <div className="lb-related-grid">
            {related.map(r => (
              <Link key={r.id} prefetch={false} className="lb-related-card" href={`/p/${r.slug}`}>
                <Engraving seed={r.slug} />
                <div className="lb-related-card-title">{r.title}</div>
                <div className="lb-related-card-meta">
                  <span>{r.date}</span>
                  {views(r)}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
