// Turning what is typed in a search field into PostgREST filters.
import { sanitizeSearchQuery } from "@/lib/search";

/** A pattern for `ilike` on a title: the words, in order, with anything between. Null when nothing was typed. */
export function titleFilter(typed: string): string | null {
  const words = sanitizeSearchQuery(typed).replace(/[%_*]/g, " ").split(/\s+/).filter(Boolean);
  return words.length ? `%${words.join("%")}%` : null;
}

/**
 * Finds articles by part of a title, or by whole words anywhere in them. The word
 * search uses the indexed `search_vector` column, so it stays quick at any size.
 */
export function articleSearch(typed: string): string | null {
  const q = sanitizeSearchQuery(typed);
  const like = titleFilter(typed)?.replaceAll("%", "*");
  return like ? `title.ilike."${like}",search_vector.wfts(english)."${q}"` : null;
}
