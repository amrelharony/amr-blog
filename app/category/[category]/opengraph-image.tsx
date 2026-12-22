import { categoryBySlug } from "@/lib/categories";
import { motifFor } from "@/lib/engraving";
import { shareImage } from "@/lib/og";
import { getCategoryCount } from "@/lib/queries/articles";

// Share card per category hub. Inherits the segment's generateStaticParams.
export const runtime = "nodejs";
export const revalidate = 300;
export const alt = "Category — Amr Elharony";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  const cat = categoryBySlug(category);
  let count = 0;
  try {
    if (cat) count = await getCategoryCount(cat.label);
  } catch {
    /* leave the count off */
  }
  return shareImage({
    title: cat?.label || "Articles",
    label: count ? `${count.toLocaleString()} articles` : "Articles",
    detail: cat?.blurb,
    seed: cat?.slug || "articles",
    motif: motifFor(cat?.label, cat?.slug || "articles"),
    footer: "Amr Elharony · Fintech Bilinguals",
  });
}
