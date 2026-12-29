import { collectionMetadata } from "@/lib/community";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllPublishedForArchive } from "@/lib/queries/articles";
import { articlesInYear, groupByMonth, groupByYear } from "@/lib/archive";
import { directorySize } from "@/lib/directory";
import { fmtDate } from "@/lib/format";
import ArchiveCity from "@/components/ArchiveCity";
import { ArchiveLinks } from "@/components/DiscoveryLinks";

export const revalidate = 3600;

type Params = { params: Promise<{ year: string }> };

export async function generateStaticParams() {
  const rows = await getAllPublishedForArchive();
  return groupByYear(rows).map((y) => ({ year: String(y.year) }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { year } = await params;
  return {
    ...collectionMetadata(`/archive/${year}`, `${year} Archive`,
      `All articles published in ${year}.`),
  };
}

export default async function ArchiveYearPage({ params }: Params) {
  const { year } = await params;
  if (!/^\d{4}$/.test(year)) notFound();
  const y = Number(year);

  const rows = await getAllPublishedForArchive();
  const articles = articlesInYear(rows, y);
  if (articles.length === 0) notFound();

  // Group by month for scannability (rows are already newest-first).
  const months = new Map<string, typeof articles>();
  for (const a of articles) {
    const key = new Date(a.created_at).toLocaleDateString("en-US", {
      month: "long",
      timeZone: "UTC",
    });
    if (!months.has(key)) months.set(key, []);
    months.get(key)!.push(a);
  }

  return (
    <div className="lb-wrap" style={{ maxWidth: 900 }}>
      <nav className="lb-nav" role="navigation" aria-label="Site navigation">
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Link className="lb-nav-back" href="/archive" role="link">
            <i className="fa-solid fa-arrow-left" aria-hidden="true" /> <span>Archive</span>
          </Link>
          <span className="lb-nav-sep" aria-hidden="true" />
          <a className="lb-nav-brand" href="https://amrelharony.com" role="link">
            AMR ELHARONY
          </a>
        </div>
      </nav>

      {/* Skip-link landing point (app/layout.tsx renders the link itself). */}
      <div id="main-content" tabIndex={-1} className="lb-skip-target" />

      <header className="lb-feed-header lb-reveal">
        <h1 className="lb-feed-title" style={{ fontSize: "clamp(28px, 5vw, 48px)" }}>
          {year}
        </h1>
        <p className="lb-feed-sub">
          {articles.length.toLocaleString()} {articles.length === 1 ? "ARTICLE" : "ARTICLES"}
        </p>
        <div className="lb-feed-line" aria-hidden="true" />
      </header>

      <ArchiveCity months={groupByMonth(articles)} />

      <main className="lb-archive-list">
        {[...months.entries()].map(([month, list]) => (
          <section key={month} id={month.toLowerCase()} className="lb-archive-month">
            <h2 className="lb-archive-month-title">{month}</h2>
            {articles.length > directorySize ? (
              <Link prefetch={false} className="lb-tag-cloud-chip"
                href={`/archive/${year}/${String(new Date(list[0].created_at).getUTCMonth() + 1).padStart(2, "0")}`}>
                {month} {year} · {list.length} {list.length === 1 ? "article" : "articles"} →
              </Link>
            ) : <ArchiveLinks rows={list.map(({ slug, title, created_at }) => ({ slug, title, created_at, date: fmtDate(created_at) }))} />}
          </section>
        ))}
      </main>
    </div>
  );
}
