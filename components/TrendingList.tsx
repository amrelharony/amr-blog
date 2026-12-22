import Link from "next/link";
import type { WeeklyItem } from "@/lib/weekly-articles";
import TrendingRing from "./TrendingRing";

export default function TrendingList({
  items, title, reveal = true,
}: {
  items: WeeklyItem[];
  title: string;
  reveal?: boolean;
}) {
  return (
    <section className={reveal ? "lb-trending lb-reveal" : "lb-trending"} aria-label={title.toLowerCase()}>
      <div className="lb-trending-title">
        <svg width="22" height="20" viewBox="0 0 24 20" fill="none" stroke="var(--fb-copper)" strokeWidth="2" aria-hidden="true">
          <path d="m2 16 7-7 5 5 8-10m-7 0h7v7" />
        </svg> {title}
      </div>
      <TrendingRing slugs={items.map((a) => a.slug)} />
      <ol className="lb-trending-list">
        {items.map((a, i) => (
          <li key={a.id}>
            <Link href={`/p/${a.slug}`} prefetch={false} className="lb-trending-item">
              <span className="lb-trending-rank" aria-hidden="true">
                {i + 1}
              </span>
              <span className="lb-trending-item-title">{a.title}</span>
              <span
                className="lb-trending-views"
                aria-label={`${a.recent_views} recent views`}
              >
                👁 {a.recent_views}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
