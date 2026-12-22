// The articles to read aloud and the release that keeps each recording, for
// scripts/record.py: the newest and most read first.
import { getAllPublishedForSitemap, getPrebuiltArticleSlugs } from "@/lib/queries/articles";
import { releaseOf } from "@/lib/reader/recording";

export async function GET() {
  const [first, all] = await Promise.all([getPrebuiltArticleSlugs(), getAllPublishedForSitemap()]);
  const slugs = new Set([...first, ...all.map(({ slug }) => slug)]);
  return Response.json([...slugs].map((slug) => ({ slug, release: releaseOf(slug) })), {
    headers: { "Cache-Control": "public, s-maxage=3600" },
  });
}
