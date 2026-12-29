import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllPublishedForArchive } from "@/lib/queries/articles";
import { articlesInYear } from "@/lib/archive";
import { directorySlice } from "@/lib/directory";
import { fmtDate } from "@/lib/format";
import { collectionMetadata } from "@/lib/community";
import { ArchiveLinks } from "@/components/DiscoveryLinks";
import { DirectoryPages } from "@/components/DirectoryPages";

// Build only the directories that readers visit. Publishing invalidates these
// route patterns alongside the existing archive and topic roots.
export const dynamic = "force-static";
export const revalidate = 3600;

type Params = { params: Promise<{ year: string; month: string; rest?: string[] }> };

async function details({ params }: Params) {
  const { year, month, rest } = await params;
  if (!/^\d{4}$/.test(year) || !/^(0[1-9]|1[0-2])$/.test(month)) notFound();
  const date = new Date(`${year}-${month}-01T00:00:00Z`);
  const name = date.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  return { year, month, rest, name, base: `/archive/${year}/${month}` };
}

export async function generateMetadata(props: Params) {
  const { rest, name, base } = await details(props);
  return collectionMetadata(base + (rest ? "/" + rest[0] : ""), name + (rest ? " · Page " + rest[0] : ""),
    "Articles published in " + name + ".");
}

export default async function ArchiveMonth(props: Params) {
  const { year, month, rest, name, base } = await details(props);
  const rows = articlesInYear(await getAllPublishedForArchive(), Number(year))
    .filter(row => new Date(row.created_at).getUTCMonth() + 1 === Number(month));
  const slice = directorySlice(rows, rest);
  if (!slice) notFound();
  return (
    <main id="main-content" className="lb-wrap" style={{ maxWidth: 900 }}>
      <Link className="lb-nav-back" href={"/archive/" + year}>← All months in {year}</Link>
      <h1>{name}</h1>
      <p>{rows.length} {rows.length === 1 ? "article" : "articles"} · Page {slice.page} of {slice.pages}</p>
      <ArchiveLinks rows={slice.rows.map(({ slug, title, created_at }) => ({ slug, title, created_at, date: fmtDate(created_at) }))} />
      <DirectoryPages base={base} {...{ page: slice.page, pages: slice.pages }} />
    </main>
  );
}
