import { fmtDate } from "@/lib/format";
import type { ArticleCard } from "@/lib/types";

// One read of a popular post must not rewrite every article recommending it.
// Cache a truthful view milestone for offline/no-JS readers and hydrate the
// exact counts together, independently of the article's own views/reactions.
export function viewMilestone(views: number): number {
  if (!Number.isFinite(views) || views < 1) return 0;
  const scale = 10 ** Math.floor(Math.log10(views));
  return (views >= 5 * scale ? 5 : views >= 2 * scale ? 2 : 1) * scale;
}

export function recommendation(a: ArticleCard, includeExcerpt = false) {
  return {
    id: a.id,
    slug: a.slug,
    category: a.category,
    title: a.title,
    date: fmtDate(a.created_at),
    excerpt: includeExcerpt ? a.excerpt : undefined,
    milestone: viewMilestone(a.views),
  };
}

export type Recommendation = ReturnType<typeof recommendation>;
