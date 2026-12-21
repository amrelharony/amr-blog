import { SITE } from "@/lib/community";
// Include every published article. Exclude search results, empty indexes and private routes.
import type { MetadataRoute } from "next";
import { getAllPublishedForSitemap } from "@/lib/queries/articles";
import { CATEGORIES } from "@/lib/categories";
import { reviewDate, reviewLanguages } from "@/lib/review-capacity";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const articles = await getAllPublishedForSitemap();

  // created_at records publication. The row also holds view and reaction counts,
  // so updated_at cannot certify an editorial revision. Omit optional lastmod
  // here until a dedicated revision timestamp is available.
  const articleEntries: MetadataRoute.Sitemap = articles.map((a) => ({
    url: SITE + "/p/" + encodeURIComponent(a.slug),
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  // Category hubs rank as section landing pages — higher priority than leaves.
  const categoryEntries: MetadataRoute.Sitemap = CATEGORIES.map((c) => ({
    url: `${SITE}/category/${c.slug}`,
    changeFrequency: "weekly",
    priority: 0.9,
  }));

  // Archive year pages, derived from the same rows the article entries use.
  const years = [
    ...new Set(
      articles
        .map((a) => new Date(a.created_at).getUTCFullYear())
        .filter((y) => Number.isFinite(y)),
    ),
  ];
  const archiveEntries: MetadataRoute.Sitemap = years.map((y) => ({
    url: `${SITE}/archive/${y}`,
    changeFrequency: "monthly",
    priority: 0.5,
  }));

  const series = [...new Set(articles.map(a => a.series_name?.trim()).filter((name): name is string => !!name))];
  return [
    { url: `${SITE}/`, changeFrequency: "weekly", priority: 1.0 },
    ...categoryEntries,
    { url: `${SITE}/thoughts`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE}/archive`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE}/tags`, changeFrequency: "weekly", priority: 0.6 },
    ...(series.length ? [{ url: SITE + "/series" }] : []),
    ...series.map(name => ({ url: SITE + "/series/" + encodeURIComponent(name) })),
    { url: SITE + "/podcast", changeFrequency: "weekly", priority: 0.9 },
    ...[reviewLanguages.en, reviewLanguages.ar].map(url => ({
      url, lastModified: reviewDate, alternates: { languages: reviewLanguages },
    })),
    ...archiveEntries,
    ...articleEntries,
  ];
}
