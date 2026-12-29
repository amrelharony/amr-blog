import type { Metadata } from "next";
import { reviewOf, reviewed } from "@/lib/reviewed-articles";
import { chapterHref } from "@/lib/banking-decisions";
import { episodeGuide, guideHref, episodeId } from "@/lib/episode-guide";
import { notFound } from "next/navigation";
import Link from "next/link";
import { author, articles, community, publisher, SITE as siteUrl } from "@/lib/community";
import {
  getArticleBySlug,
  getPrebuiltArticleSlugs,
  getReadNextAndRelated,
  getSeriesSiblings,
} from "@/lib/queries/articles";
import { getRecording } from "@/lib/queries/recording";
import { renderArticleHtml } from "@/lib/markdown/parse";
import { takeaways } from "@/lib/reader/points";
import { outline } from "@/lib/reader/outline";
import { explain } from "@/lib/reader/terms";
import { figures, illustrate } from "@/lib/illustrate";
import { fmtDate, readingTime, isoDate } from "@/lib/format";
import { shareMessage, shareUrls } from "@/lib/share";
import { articleCrumbs, breadcrumbJsonLd } from "@/lib/breadcrumbs";
import { Exhibit } from "@/components/Exhibit";
import ArticleAnimations from "@/components/ArticleAnimations";
import ArticleExtras from "@/components/ArticleExtras";
import Reader, { ReaderRail, StartButtons } from "@/components/reader/Reader";
import ArticleEngagement from "@/components/ArticleEngagement";
import ReadingTracker from "@/components/ReadingTracker";
import CollectionsManager from "@/components/CollectionsManager";
import PdfViewer from "@/components/PdfViewer";
import Breadcrumbs from "@/components/Breadcrumbs";
import ReadNext from "@/components/ReadNext";
import Engraving from "@/components/Engraving";
import Vignettes from "@/components/Vignettes";
import { ArticleCounts, ArticleViews } from "@/components/ArticleCounts";
import { recommendation, viewMilestone } from "@/lib/recommendations";
import ShareActions from "@/components/ShareActions";
import ArticleTrending from "@/components/ArticleTrending";
import "@/app/reader.css";

// Publishing, editing, renaming, unpublishing and scheduled releases
// invalidate the affected slugs on demand. A day is a fallback for missed
// events, new recordings and changes to series or related links. Keep the
// recording fetch in sync: a shorter fetch lifetime lowers the whole route.
// Exact engagement counts refresh separately, even on a warm page.
export const revalidate = 86400;
// New releases render less-visited and newly published URLs the first time
// they are requested, with the same metadata and invalidation as warm pages.
export const dynamicParams = true;

type Params = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const slugs = await getPrebuiltArticleSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const original = await getArticleBySlug(slug);
  const a = reviewed(original);
  if (!a) return { title: "Not found", robots: { index: false } };
  const description = a.excerpt || a.title;
  return {
    // `absolute` drops the layout's "· Fintech Bilinguals" suffix so the keyword-rich
    // article title isn't pushed past the ~60-char SERP width.
    title: { absolute: a.title },
    description,
    authors: [{ name: author.name, url: author.url }],
    ...(a.tags?.length ? { keywords: a.tags } : {}),
    alternates: { canonical: `/p/${a.slug}` },
    // og:image / twitter:image come from the generated opengraph-image.tsx /
    // twitter-image.tsx cards in this segment (branded, title-bearing).
    openGraph: {
      type: "article",
      title: a.title,
      description,
      url: `/p/${a.slug}`,
      siteName: community.name,
      authors: [author.url],
      publishedTime: a.created_at,
      tags: a.tags,
    },
    twitter: {
      card: "summary_large_image",
      title: a.title,
      description,
    },
  };
}

export default async function ArticlePage({ params }: Params) {
  const { slug } = await params;
  const original = await getArticleBySlug(slug);
  const a = reviewed(original);
  if (!a || !original) notFound();
  const check = reviewOf(original);
  const guest = check && episodeGuide.find(g => g.number === check.decision.number);

  const { html: text, items } = outline(renderArticleHtml(a.content));
  const html = illustrate(explain(text), a.slug);
  const points = a.tldr ? takeaways(a.tldr) : [];
  const url = `${siteUrl}/p/${a.slug}`;
  const shareText = shareMessage(a.title, a.excerpt);
  const share = shareUrls(a.title, a.excerpt, url);
  const words = (a.content || "").split(/\s+/).filter(Boolean).length;

  const [{ readNext, related }, siblings, recording] = await Promise.all([
    getReadNextAndRelated({ id: a.id, tags: a.tags || [] }),
    a.series_name ? getSeriesSiblings(a.series_name) : Promise.resolve([]),
    getRecording(a.slug, text),
  ]);
  const seriesIdx = siblings.findIndex((s) => s.id === a.id);
  const showSeries = siblings.length >= 2 && seriesIdx !== -1;
  const seriesPrev = showSeries && seriesIdx > 0 ? siblings[seriesIdx - 1] : null;
  const seriesNext = showSeries && seriesIdx < siblings.length - 1 ? siblings[seriesIdx + 1] : null;
  const showRelated = related.length >= 2;
  const upcoming = seriesNext ?? readNext;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": url + "#article",
    url,
    image: url + "/opengraph-image",
    ...(a.category ? { articleSection: a.category } : {}),
    headline: a.title,
    description: a.excerpt || a.title,
    datePublished: a.created_at,
    ...(check ? { dateModified: "2026-12-29", citation: check.revision.url } : {}),
    inLanguage: "en",
    wordCount: words,
    ...(a.tldr ? { abstract: a.tldr } : {}),
    author,
    publisher,
    isPartOf: { "@id": articles["@id"], "@type": articles["@type"], name: articles.name, url: articles.url },
    mainEntityOfPage: url,
    ...(a.tags?.length ? { keywords: a.tags.join(", ") } : {}),
  };

  // Breadcrumb trail — shared builder feeds both the JSON-LD and the visible
  // <Breadcrumbs> nav so they can never diverge (lib/breadcrumbs.ts).
  const crumbs = articleCrumbs(a, siteUrl);
  const breadcrumbLd = breadcrumbJsonLd(crumbs);

  return (
    <div className="lb-wrap rd-page">
      <script
        type="application/ld+json"
        // Escape `<` so a title/excerpt containing "</script>" can't break out of the tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, "\\u003c") }}
      />
      <nav className="lb-nav" role="navigation" aria-label="Article navigation">
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Link className="lb-nav-back" href="/" role="link">
            <i className="fa-solid fa-arrow-left" aria-hidden="true" /> <span>Articles</span>
          </Link>
          <span className="lb-nav-sep" aria-hidden="true" />
          <a className="lb-nav-brand" href={author.url} rel="author">
            AMR ELHARONY
          </a>
        </div>
      </nav>

      <Breadcrumbs crumbs={crumbs} siteUrl={siteUrl} />
      {/* Skip-link landing point (app/layout.tsx renders the link itself). */}
      <div id="main-content" tabIndex={-1} className="lb-skip-target" />

      <ArticleCounts key={a.id} articleId={a.id}>
      <Reader key={a.slug} articleId={a.id} slug={a.slug} title={a.title} url={url} items={items} minutes={Math.max(1, Math.ceil(words / 200))}
        figures={figures(html, a.slug)} points={points} next={upcoming && { slug: upcoming.slug, title: upcoming.title }} ends={showSeries && !seriesNext} recording={recording}>
      <div id="lbArticle">
        <article
          className="lb-article"
          data-article-id={a.id}
        >
          <header className="lb-article-header">
            <Exhibit className="fb-plate-article" seed={a.slug} travels />
            <h1 className="lb-article-h1 lb-reveal">
              {a.title}
            </h1>
            {a.excerpt && (
              <p className={`lb-article-excerpt lb-reveal${a.tldr ? " rd-has-summary" : ""}`}>
                {a.excerpt}
              </p>
            )}
            <div className="lb-article-meta lb-reveal">
              <span>By <a href={author.url} rel="author">{author.name}</a></span>
              <time dateTime={isoDate(a.created_at)}>{fmtDate(a.created_at)}</time>
              {check && <span>Checked <time dateTime="2026-12-29">29 December 2026</time></span>}
              <span>{readingTime(a.content)}</span>
              <ArticleViews milestone={viewMilestone(a.views)} />
            </div>
            <StartButtons />
          </header>

          <div className="rd-body">
          <ReaderRail />
          <div className="rd-column">
          {a.tldr && (
            <aside className="lb-tldr lb-reveal" aria-label="Key takeaways">
              <div className="lb-tldr-label">
                <i className="fa-solid fa-bolt" aria-hidden="true" /> Key takeaways
              </div>
              <ul className="lb-tldr-body">{points.map((point) => <li key={point}>{point}</li>)}</ul>
            </aside>
          )}

          {showSeries && (
            <div className="lb-series-nav">
              {seriesPrev ? (
                <Link className="lb-series-nav-btn" prefetch={false} href={`/p/${seriesPrev.slug}`}>
                  <i className="fa-solid fa-chevron-left" /> Prev
                </Link>
              ) : (
                <span className="lb-series-nav-btn disabled">
                  <i className="fa-solid fa-chevron-left" /> Prev
                </span>
              )}
              <span className="lb-series-nav-title">
                {a.series_name} — Part {seriesIdx + 1} of {siblings.length}
              </span>
              {seriesNext ? (
                <Link className="lb-series-nav-btn" prefetch={false} href={`/p/${seriesNext.slug}`}>
                  Next <i className="fa-solid fa-chevron-right" />
                </Link>
              ) : (
                <span className="lb-series-nav-btn disabled">
                  Next <i className="fa-solid fa-chevron-right" />
                </span>
              )}
            </div>
          )}

          <div
            className="lb-content has-dropcap"
            dangerouslySetInnerHTML={{ __html: html }}
          />
          {check && guest && (
            <section className="fb-decision" aria-labelledby="decision">
              <p>Source · <a href={check.revision.url}>{check.revision.source} ↗</a></p>
              <h2 id="decision">Make a decision</h2>
              <p>{check.decision.exercise}</p>
              <Link href={guideHref(guest.number) + "#decision"} data-ae-content={episodeId(guest.number)} data-ae-action="started">
                Try the exercise from the {guest.guest} episode →
              </Link>
              <a href={chapterHref(check.decision.chapter)} data-ae-content={"chapter-" + check.decision.chapter}>
                Chapter {check.decision.chapter} · {check.decision.subject} ↗
              </a>
            </section>
          )}
          <Vignettes slug={a.slug} />

          {a.pdf_url && <PdfViewer url={a.pdf_url} name={a.pdf_name} />}

          {a.source_url && (
            <p className="lb-source-note lb-reveal">
              Originally published on{" "}
              <a href={a.source_url} target="_blank" rel="noopener nofollow">
                LinkedIn <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />
              </a>
              .
            </p>
          )}

          {(a.tags || []).length > 0 && (
            <div className="lb-article-tags lb-reveal">
              {a.tags.map((t) => (
                <span key={t} className="lb-card-tag">
                  {t}
                </span>
              ))}
              <Link href="/tags" prefetch={false}>Browse topics →</Link>
            </div>
          )}

          <footer className="lb-article-footer lb-reveal">
            <div className="lb-share-panel">
              <a
                className="lb-share-icon twitter"
                href={share.x}
                target="_blank"
                rel="noopener"
                title="Share on X"
                aria-label="Share on X"
              >
                <i className="fa-brands fa-x-twitter" aria-hidden="true" />
              </a>
              <a
                className="lb-share-icon linkedin"
                href={share.linkedin}
                target="_blank"
                rel="noopener"
                title="Share on LinkedIn"
                aria-label="Share on LinkedIn"
              >
                <i className="fa-brands fa-linkedin-in" aria-hidden="true" />
              </a>
              <a
                className="lb-share-icon whatsapp"
                href={share.whatsapp}
                target="_blank"
                rel="noopener"
                title="Share on WhatsApp"
                aria-label="Share on WhatsApp"
              >
                <i className="fa-brands fa-whatsapp" aria-hidden="true" />
              </a>
              <a
                className="lb-share-icon telegram"
                href={share.telegram}
                target="_blank"
                rel="noopener"
                title="Share on Telegram"
                aria-label="Share on Telegram"
              >
                <i className="fa-brands fa-telegram" aria-hidden="true" />
              </a>
              <a
                className="lb-share-icon email"
                href={share.email}
                title="Share via Email"
                aria-label="Share via Email"
              >
                <i className="fa-solid fa-envelope" aria-hidden="true" />
              </a>
              <ShareActions url={url} title={a.title} text={shareText} />
              <CollectionsManager articleId={a.id} slug={a.slug} title={a.title} coverImage={a.cover_image || ""} />
            </div>
          </footer>
          </div>
          </div>

          <div className="rd-after">
          {readNext && (
            <ReadNext
              first={recommendation(readNext, true)}
              related={showRelated ? related.map(r => recommendation(r)) : []}
            />
          )}

          <ArticleTrending />

          <div className="lb-author-card lb-reveal">
            <div className="lb-author-avatar lb-author-monogram" aria-hidden="true">
              <Engraving seed="fintech-bilinguals" motif="rosette" focus={0.5} />
              <b>AE</b>
            </div>
            <div className="lb-author-info">
              <div className="lb-author-name">
                <a href={author.url} rel="author">{author.name}</a>
              </div>
              <div className="lb-author-bio">
                Fintech author, speaker and mentor. Founder and host of{" "}
                <Link href="/podcast">Fintech Bilinguals</Link> and author of{" "}
                <a href="https://bilingualexecutive.amrelharony.com/">The Bilingual Executive series</a>.
              </div>
              <div className="lb-author-links">
                <a
                  className="lb-author-link"
                  href={community.authorLinkedin}
                  aria-label="Amr Elharony on LinkedIn"
                  target="_blank"
                  rel="noopener"
                >
                  <i className="fa-brands fa-linkedin-in" /> LinkedIn
                </a>
                <a
                  className="lb-author-link"
                  href="https://t.me/Amrmelharony"
                  target="_blank"
                  rel="noopener"
                >
                  <i className="fa-brands fa-telegram" /> Telegram
                </a>
                <a
                  className="lb-author-link"
                  href="https://adplist.org/mentors/amr-elharony"
                  target="_blank"
                  rel="noopener"
                >
                  <i className="fa-solid fa-calendar-check" /> ADPList
                </a>
              </div>
            </div>
          </div>
          <ArticleEngagement articleId={a.id} slug={a.slug} initialReactions={a.reactions || {}} />
          </div>
        </article>
      </div>
      </Reader>
      </ArticleCounts>
      <ArticleAnimations slug={a.slug} />
      <ArticleExtras slug={a.slug} />
      <ReadingTracker articleId={a.id} slug={a.slug} title={a.title} coverImage={a.cover_image || ""} tags={a.tags || []} />
    </div>
  );
}
