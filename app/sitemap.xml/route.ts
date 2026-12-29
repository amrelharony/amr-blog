import { pilotSlugs } from "@/lib/episode-guide";
import { CATEGORIES } from "@/lib/categories";
import { SITE } from "@/lib/community";
import { esc } from "@/lib/format";
import { getAllPublishedForSitemap } from "@/lib/queries/articles";
import { reviewDate, reviewLanguages } from "@/lib/review-capacity";

export const revalidate = 3600;

// Escape once at the XML boundary, after encoding individual URL segments.
function xml(value: string) {
  return esc(value).replace(/'/g, "&apos;");
}

function entry(url: string) {
  return `<url><loc>${xml(url)}</loc></url>`;
}

// Sitemap 0.9 requires lastmod before extensions. Next's metadata serializer
// writes xhtml:link first, so render these two translated pages explicitly.
function reviewEntry(url: string) {
  const alternates = Object.entries(reviewLanguages).map(([language, href]) =>
    `<xhtml:link rel="alternate" hreflang="${xml(language)}" href="${xml(href)}" />`,
  ).join("");
  return `<url><loc>${xml(url)}</loc><lastmod>${xml(reviewDate)}</lastmod>${alternates}</url>`;
}

export async function GET() {
  const articles = await getAllPublishedForSitemap();
  const years = new Set(
    articles.map(a => new Date(a.created_at).getUTCFullYear()).filter(Number.isFinite),
  );
  const series = new Set(
    articles.map(a => a.series_name?.trim()).filter((name): name is string => !!name),
  );

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    entry(SITE + "/"),
    ...CATEGORIES.map(c => entry(SITE + "/category/" + c.slug)),
    entry(SITE + "/thoughts"),
    entry(SITE + "/archive"),
    entry(SITE + "/tags"),
    ...(series.size ? [entry(SITE + "/series")] : []),
    ...Array.from(series, name => entry(SITE + "/series/" + encodeURIComponent(name))),
    entry(SITE + "/podcast"),
    ...Array.from(pilotSlugs.values(), slug => entry(SITE + "/podcast/" + slug)),
    reviewEntry(reviewLanguages.en),
    reviewEntry(reviewLanguages.ar),
    ...Array.from(years, year => entry(SITE + "/archive/" + year)),
    // Article updated_at also changes on engagement, so it cannot certify an edit.
    ...articles.map(a => entry(SITE + "/p/" + encodeURIComponent(a.slug))),
    "</urlset>",
  ].join("\n");
  return new Response(body, {
    headers: {
      "Content-Type": "application/xml",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
