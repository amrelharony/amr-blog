import Link from "next/link";
import type { WeeklyItem } from "@/lib/weekly-articles";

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
        <i className="fa-solid fa-arrow-trend-up" aria-hidden="true" /> {title}
      </div>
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
