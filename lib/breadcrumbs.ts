// Breadcrumb builders shared by the visible <Breadcrumbs> nav and the
// BreadcrumbList JSON-LD, so the two can never diverge.
import { categoryByLabel } from "./categories";

export interface Crumb {
  name: string;
  item: string;
}

// A tag can lead to a noindex collection containing only this article. Use the
// published category or the same UTC year as the archive and sitemap instead.
export function articleCrumbs(
  a: { title: string; slug: string; category?: string | null; created_at?: string | null },
  siteUrl: string,
): Crumb[] {
  const category = categoryByLabel(a.category?.trim() ?? "");
  const trail = category ? categoryCrumbs(category, siteUrl) : [{ name: "Home", item: siteUrl }];
  if (!category && a.created_at) {
    const year = new Date(a.created_at).getUTCFullYear();
    if (year >= 1000 && year <= 9999) {
      trail.push({ name: `${year} Archive`, item: `${siteUrl}/archive/${year}` });
    }
  }
  return [...trail, { name: a.title, item: `${siteUrl}/p/${a.slug}` }];
}

/** Category trail: Home → category hub. */
export function categoryCrumbs(
  cat: { label: string; slug: string },
  siteUrl: string,
): Crumb[] {
  return [
    { name: "Home", item: siteUrl },
    { name: cat.label, item: `${siteUrl}/category/${cat.slug}` },
  ];
}

export function breadcrumbJsonLd(crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: c.item,
    })),
  };
}
