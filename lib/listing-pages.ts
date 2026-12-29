// On-demand revalidation for every page and feed that lists articles.
//
// They are cached for up to an hour. Until this list existed the publish paths each
// marked a different few of them, so an unpublished article stayed in the archive,
// its category and /feed.json, which carries the full text.
import { revalidatePath } from "next/cache";

/** Mark all listings stale; each one regenerates on its next visit. */
export function revalidateListings(): void {
  for (const path of ["/", "/archive", "/series", "/tags", "/sitemap.xml", "/feed.xml", "/feed.json"]) {
    revalidatePath(path);
  }
  revalidatePath("/category/[category]", "page");
  revalidatePath("/archive/[year]", "page");
  revalidatePath("/archive/[year]/[month]/[[...rest]]", "page");
  revalidatePath("/tags/[letter]/[[...rest]]", "page");
  revalidatePath("/api/topics");
  revalidatePath("/series/[name]", "page");
  // Route handlers carry a "<route>/layout" derived tag, not "<route>/page".
  revalidatePath("/feed/category/[category]", "layout");
}
