import { author, website, SITE as siteUrl } from "@/lib/community";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getArticlesByCategory, getCategoryCount } from "@/lib/queries/articles";
import { CATEGORIES, categoryBySlug } from "@/lib/categories";
import { CATEGORY_PAGE_SIZE } from "@/lib/constants";
import Engraving from "@/components/Engraving";
import { CategoryFigure } from "@/components/Exhibit";
import BankingPaths from "@/components/BankingPaths";
import ArticleCardV2 from "@/components/ArticleCardV2";
import FeedAnimations from "@/components/FeedAnimations";
import FeedLoadMore from "@/components/FeedLoadMore";
import Breadcrumbs from "@/components/Breadcrumbs";
import { categoryCrumbs, breadcrumbJsonLd } from "@/lib/breadcrumbs";

// Like the home feed, each category is also refreshed by revalidateListings.
export const revalidate = 3600;

type Params = { params: Promise<{ category: string }> };

// Prerender the three category hubs at build; the rest loads via infinite scroll.
export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { category } = await params;
  const cat = categoryBySlug(category);
  if (!cat) return { title: "Not found", robots: { index: false } };
  const title = `${cat.label} Articles`;
  return {
    title,
    description: cat.blurb,
    alternates: {
      canonical: `/category/${cat.slug}`,
      types: { "application/rss+xml": `/feed/category/${cat.slug}` },
    },
    openGraph: {
      type: "website",
      title: `${cat.label} — Fintech Bilinguals`,
      description: cat.blurb,
      url: `/category/${cat.slug}`,
    },
    twitter: { card: "summary_large_image", title, description: cat.blurb },
  };
}

export default async function CategoryPage({ params }: Params) {
  const { category } = await params;
  const cat = categoryBySlug(category);
  if (!cat) notFound();

  const [articles, total] = await Promise.all([
    getArticlesByCategory(cat.label, CATEGORY_PAGE_SIZE, 0),
    getCategoryCount(cat.label),
  ]);
  const hasMore = total > articles.length;

  const collectionLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${cat.label} Articles`,
    description: cat.blurb,
    url: `${siteUrl}/category/${cat.slug}`,
    isPartOf: website,
    author,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: total,
      itemListElement: articles.map((a, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${siteUrl}/p/${a.slug}`,
        name: a.title,
      })),
    },
  };
  // Shared builder feeds both the JSON-LD and the visible nav (lib/breadcrumbs.ts).
  const crumbs = categoryCrumbs(cat, siteUrl);
  const breadcrumbLd = breadcrumbJsonLd(crumbs);

  return (
    <div className="lb-wrap" style={{ maxWidth: 900 }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionLd).replace(/</g, "\\u003c") }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, "\\u003c") }}
      />
      <nav className="lb-nav" role="navigation" aria-label="Site navigation">
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Link className="lb-nav-back" href="/" role="link">
            <i className="fa-solid fa-arrow-left" aria-hidden="true" /> <span>Articles</span>
          </Link>
          <span className="lb-nav-sep" aria-hidden="true" />
          <a className="lb-nav-brand" href="https://amrelharony.com" role="link">
            AMR ELHARONY
          </a>
        </div>
      </nav>

      <Breadcrumbs crumbs={crumbs} siteUrl={siteUrl} />
      {/* Skip-link landing point (app/layout.tsx renders the link itself). */}
      <div id="main-content" tabIndex={-1} className="lb-skip-target" />

      <header className="lb-feed-header fb-head lb-reveal">
        <CategoryFigure slug={cat.slug} label={cat.label} />
        <h1 className="lb-feed-title" style={{ fontSize: "clamp(28px, 5vw, 48px)" }}>
          {cat.label}
        </h1>
        <p className="lb-feed-sub">
          {total.toLocaleString()} {total === 1 ? "ARTICLE" : "ARTICLES"}
        </p>
        <p className="lb-cat-blurb">{cat.blurb}</p>
        {cat.slug === "fintech" && (
          <p className="lb-cat-blurb">
            <Link href="/review-capacity">Banking AI exercise · 60 cases and four hours to review them</Link>
            {" · "}<Link lang="ar" dir="rtl" hrefLang="ar" href="/ar/review-capacity">اقرأ التمرين بالعربية</Link>
          </p>
        )}
        <div className="lb-feed-line" aria-hidden="true" />
      </header>
      {cat.slug === "fintech" && <BankingPaths />}

      <nav className="lb-cat-filters" aria-label="Categories">
        <Link className="lb-cat-chip" href="/#articles">Latest</Link>
        {CATEGORIES.map((c) => (
          <Link
            key={c.slug}
            className={"lb-cat-chip" + (c.slug === cat.slug ? " active" : "")}
            href={c.slug === cat.slug ? "#lbGrid" : `/category/${c.slug}`}
            aria-current={c.slug === cat.slug ? "page" : undefined}
          >{c.label}</Link>
        ))}
      </nav>

      <main id="lbGrid" aria-label="Article list">
        {articles.length === 0 ? (
          <div className="lb-empty" role="status">
            <Engraving className="fb-medallion" seed="carton" motif="carton" focus={0.5} />
            No articles in this category yet.
          </div>
        ) : (
          <>
            <div className="lb-card-grid">
              {articles.map((a, idx) => (
                <ArticleCardV2 key={a.id} a={a} idx={idx} />
              ))}
            </div>
            <FeedLoadMore
              category={cat.label}
              initialSlugs={articles.map((a) => a.slug)}
              hasMore={hasMore}
            />
          </>
        )}
      </main>

      <FeedAnimations />
    </div>
  );
}
