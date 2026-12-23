// "Pick one for me": one article out of the recent ones, for this reader.
import { buildAffinity, rankForYou, scoreArticle, type HistoryEntry } from "@/lib/affinity";
import type { ArticleCard } from "@/lib/types";

export interface Pick { slug: string; title: string; why: string }

/** Of those that fit best, he draws one, so that asking again is worth it. */
const HAND = 5;

/**
 * `shown` are the ones he drew before. The reader's history stays in the browser: the pool
 * is the same for everyone.
 */
export function pickFor(pool: ArticleCard[], history: Record<string, HistoryEntry>, shown: string[], random = Math.random): Pick | null {
  const known = new Set(Object.values(history).flatMap(({ slug, progress = 0, completed }) => slug && (completed || progress > 0) ? [slug] : []));
  const left = pool.filter(({ slug }) => !known.has(slug) && !shown.includes(slug));
  if (!left.length) return null;
  const affinity = buildAffinity(history);
  const liked = rankForYou(left, affinity, { excludeSlugs: new Set(), n: HAND });
  const hand = liked.length ? liked : [...left].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, HAND);
  const drawn = hand[Math.min(hand.length - 1, Math.floor(random() * hand.length))];
  // Only what is true of it: a subject they have read about, or what readers opened most.
  const tag = [...drawn.tags ?? []].sort((a, b) => scoreArticle([b], affinity) - scoreArticle([a], affinity))[0];
  const why = liked.length ? `You have been reading about ${tag}.` : (drawn.views || 0) > 0 ? "Readers open this one a lot." : "It is one of the latest.";
  return { slug: drawn.slug, title: drawn.title, why };
}
