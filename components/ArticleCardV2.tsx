import Link from "next/link";
import { fmtDate } from "@/lib/format";
import { rxCount, isTrending } from "@/lib/ranking";
import type { ArticleCard } from "@/lib/types";
import Engraving from "./Engraving";

// Feed/tag card markup, shared by the server pages (app/page.tsx,
// app/tag/[tag]/page.tsx) and the client load-more appender. No hooks, so it
// renders identically in both worlds. `idx` only staggers the reveal delay.
// `travels` carries the plate into the article it opens. Turn it off where a page can
// show the same article twice, since a travelling plate must be the only one.
export default function ArticleCardV2({ a, idx, travels = true }: { a: ArticleCard; idx: number; travels?: boolean }) {
  const rc = rxCount(a.reactions);
  return (
    <Link
      className="lb-card-v2 lb-reveal"
      prefetch={false}
      style={{ transitionDelay: `${((idx % 2) * 0.07).toFixed(2)}s` }}
      href={`/p/${a.slug}`}
      aria-label={a.title}
    >
      <Engraving seed={a.slug} category={a.category} travels={travels} />
      <div className="lb-card-v2-body">
        <div className="lb-card-v2-date">
          {fmtDate(a.created_at)}
          {a.category && <span className="lb-card-v2-topic">{a.category}</span>}
          {isTrending(a) && (
            <span className="lb-trending-badge">
              {" "}
              Trending
            </span>
          )}
        </div>
        <div className="lb-card-v2-title">{a.title}</div>
        <div className="lb-card-v2-excerpt">{a.excerpt}</div>
        <div className="lb-card-v2-footer">
          <div className="lb-card-v2-tags">
            {(a.tags || []).slice(0, 2).map((t) => (
              <span key={t} className="lb-card-tag">
                {t}
              </span>
            ))}
            {a.series_name && <span className="lb-series-badge">{a.series_name}</span>}
          </div>
          <div className="lb-card-v2-stats lb-social-proof">
            <span>{a.views || 0} {a.views === 1 ? "view" : "views"}</span>
            {rc > 0 && <span>❤ {rc}</span>}
          </div>
        </div>
      </div>
    </Link>
  );
}
