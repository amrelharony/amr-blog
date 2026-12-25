import { getArticleBySlug } from "@/lib/queries/articles";
import { motifFor } from "@/lib/engraving";
import { shareImage } from "@/lib/og";

// Share card per article: its title beside the same engraving the page shows.
// Keep this independent of the page lifetime: share cards use their own
// paths, so a title change should still reach them on the hourly schedule.
export const runtime = "nodejs";
export const revalidate = 3600;
export const alt = "Article preview — Amr Elharony";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let article = null;
  try {
    article = await getArticleBySlug(slug);
  } catch {
    // fall through to the generic site card below
  }
  return shareImage({
    title: (article?.title || "Fintech Bilinguals").slice(0, 140),
    label: article?.category || "Fintech Bilinguals",
    seed: slug,
    motif: motifFor(null, slug),
    footer: article ? "Amr Elharony · Fintech Bilinguals" : "Amr Elharony",
  });
}
