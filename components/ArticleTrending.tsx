"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getBrowserClient } from "@/lib/supabase/browser";
import { weeklyReader, type WeeklyItem } from "@/lib/weekly-articles";
import TrendingList from "./TrendingList";

// Keep site-wide view changes out of every article's HTML and RSC cache.
// The same public, published-only ranking remains server rendered on the feed.
const readWeekly = weeklyReader(async () => {
  const { data, error } = await getBrowserClient()
    .rpc("get_trending_articles", { p_days: 7, p_count: 4 })
    .select("id,title,slug,recent_views");
  if (error) throw error;
  return (data ?? []) as WeeklyItem[];
});

export default function ArticleTrending() {
  const target = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<WeeklyItem[]>([]);

  useEffect(() => {
    let mounted = true;
    const load = () => {
      readWeekly().then(rows => {
        if (mounted) setItems(rows);
      }).catch(() => { /* The regular feed link remains available. */ });
    };
    if (!target.current || !("IntersectionObserver" in window)) {
      load();
      return () => { mounted = false; };
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        load();
      }
    }, { rootMargin: "1200px 0px" });
    observer.observe(target.current);
    return () => {
      mounted = false;
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={target}>
      {items.length >= 3 ? (
        <TrendingList items={items} title="POPULAR THIS WEEK" reveal={false} />
      ) : (
        <Link className="lb-weekly-link" href="/#trending" prefetch={false}>Explore more on Fintech Bilinguals →</Link>
      )}
    </div>
  );
}
