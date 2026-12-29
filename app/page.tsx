import type { Metadata } from "next";
import Link from "next/link";
import { author, articles, community, podcast, publisher, website } from "@/lib/community";
import styles from "./community.module.css";
import { getEpisodes } from "@/lib/podcast";
import { episodeGuide, guideFor, guideHref, episodeId } from "@/lib/episode-guide";
import { fmtDate } from "@/lib/format";
import { getFeedArticles } from "@/lib/queries/articles";
import { FEED_PAGE_SIZE } from "@/lib/constants";
import { CATEGORIES } from "@/lib/categories";
import type { ArticleCard } from "@/lib/types";
import HeroScene from "@/components/HeroScene";
import Opening from "@/components/Opening";
import Engraving from "@/components/Engraving";
import Conversation from "@/components/Conversation";
import BankingPaths from "@/components/BankingPaths";
import ArticleCardV2 from "@/components/ArticleCardV2";
import FeedLoadMore from "@/components/FeedLoadMore";
import FeedTitle from "@/components/FeedTitle";
import FeedSearch from "@/components/FeedSearch";
import NewsletterSignup from "@/components/NewsletterSignup";
import ContinueReading from "@/components/ContinueReading";
import ForYou from "@/components/ForYou";
import CollectionsStrip from "@/components/CollectionsStrip";
import ReaderStats from "@/components/ReaderStats";
import TrendingStrip from "@/components/TrendingStrip";

// ISR: the feed revalidates hourly, and on demand when an article is saved or
// published (/api/articles, /api/revalidate) and after scheduled posts go live
// (/api/publishing/hourly, dispatched by Supabase Cron). The timer only
// refreshes counts and the trending strip, which an hour's lag doesn't hurt.
export const revalidate = 3600;

const title = "Fintech Bilinguals | Articles and podcast by Amr Elharony";
const description =
  "Read about banking and technology, listen to the Fintech Bilinguals podcast on Spotify and watch Amr Elharony’s conversations on YouTube.";
export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: {
    canonical: community.url,
    types: { "application/rss+xml": "/feed.xml", "application/feed+json": "/feed.json" },
  },
  authors: [{ name: author.name, url: author.url }],
  openGraph: { title, description, type: "website", url: community.url, siteName: community.name },
  twitter: { title, description, card: "summary_large_image" },
};

const communitySchema = {
  "@context": "https://schema.org",
  "@graph": [author, publisher, website, articles, podcast],
};

function topTags(list: ArticleCard[], n = 10): string[] {
  const counts: Record<string, number> = {};
  for (const a of list) for (const t of a.tags || []) counts[t] = (counts[t] || 0) + 1;
  return Object.keys(counts)
    .sort((a, b) => counts[b] - counts[a])
    .slice(0, n);
}

export default async function FeedPage() {
  // Show recent writing across all topics. /api/feed uses the same ordering.
  const [rows, episodes] = await Promise.all([
    getFeedArticles(FEED_PAGE_SIZE + 1), getEpisodes().catch(() => []),
  ]);
  const latest = episodes[0];
  const guide = latest ? guideFor(latest) : episodeGuide[0];
  const episodeLabel = guide ? episodeId(guide.number) : "podcast";
  const hasMore = rows.length > FEED_PAGE_SIZE;
  const articles = hasMore ? rows.slice(0, FEED_PAGE_SIZE) : rows;
  const tags = topTags(articles);

  return (
    <>
    <Opening />
    <HeroScene stand="ring-stand" className={styles.scene} />
    <div className={"lb-wrap " + styles.home}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(communitySchema).replace(/</g, "\\u003c") }}
      />
      <div id="main-content" tabIndex={-1} className="lb-skip-target" />

      <header className={styles.intro}>
        <div className={styles.lead}>
          <p className={styles.byline}>By <a href={author.url} rel="author">{author.name}</a></p>
          <FeedTitle />
          <p className={styles.summary}>A bank has four hours to check 60 payment disputes. Can one reviewer finish the work?</p>
          <div className={styles.links}>
            <Link href="/review-capacity" data-ae-action="started" data-ae-content="review-capacity">Try the case →</Link>
            <Link href="/ar/review-capacity" lang="ar" dir="rtl" hrefLang="ar" data-ae-action="started" data-ae-content="review-capacity">جرّب التمرين بالعربية</Link>
          </div>
          <p className={styles.reading}>Reviewed article · <Link prefetch={false} href="/p/how-credit-card-companies-use-big-data-to-detect-fraud">How card issuers detect fraud →</Link></p>
        </div>
        <div id="ring-stand" className={styles.ring} aria-hidden="true" />
        <section className={styles.podcast} id="podcast" aria-labelledby="podcast-title">
          <svg className={styles.mic} width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <circle cx="32" cy="32" r="31" fill="#102f35" stroke="#e7b576" strokeWidth="1.4" />
            <g stroke="#f8deb5" strokeWidth="2.3" strokeLinecap="round">
              <rect x="25" y="13" width="14" height="24" rx="7" />
              <path d="M19 30a13 13 0 0026 0M32 43v7m-6 0h12M25 21h4m-4 5h4m6-5h4m-4 5h4" />
            </g>
          </svg>
          <div>
            <p className={styles.episodeDate}>Latest episode · {fmtDate(latest?.date ?? episodeGuide[0].date)}</p>
            <h2 id="podcast-title">
              <Link href={guide ? guideHref(guide.number) : "/podcast#episodes"} data-ae-content={episodeLabel}>
                {guide ? guide.guest + " on " + guide.topic.toLowerCase() : latest.title} →
              </Link>
            </h2>
          </div>
          <Conversation className={styles.wave} />
          <div className={styles.channels}>
            <a href={guide?.url ?? latest.url} data-ae-action="listened" data-ae-content={episodeLabel} aria-label="Listen on Spotify">
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="11.5" fill="currentColor" />
                <g fill="none" stroke="#103b3b" strokeLinecap="round">
                  <path d="M5 8c4.5-1.5 10-1.1 14 1.1" strokeWidth="2.1" />
                  <path d="M6 12c4.1-1.2 8.2-.8 11.5 1.1" strokeWidth="1.8" />
                  <path d="M6.6 15.6c3.5-.95 6.8-.6 9.6 1" strokeWidth="1.5" />
                </g>
              </svg>Spotify
            </a>
            <a href={community.streams} aria-label="Watch on YouTube">
              <svg width="20" height="18" viewBox="0 0 24 18" aria-hidden="true">
                <path fill="currentColor" fillRule="evenodd" d="M12 1C1 1 0 1 0 9s1 8 12 8 12 0 12-8-1-8-12-8ZM9.5 5.4v7.2L16 9Z" />
              </svg>YouTube
            </a>
          </div>
        </section>
      </header>

      <BankingPaths />
      <h2 className={styles.archiveTitle}>Business and technology archive</h2>
      {articles.length > 0 && <p className={styles.latest}>Latest article · <time dateTime={articles[0].created_at}>{fmtDate(articles[0].created_at)}</time></p>}
      <section id="articles" className={styles.browse} aria-label="Find articles">
        <nav className={styles.categories} aria-label="Browse by category">
          <Link href="#lbGrid" aria-current="page">Latest</Link>
          {CATEGORIES.map((c) => (
            <Link key={c.slug} href={`/category/${c.slug}`}>{c.label}</Link>
          ))}
        </nav>
        <div className="lb-search-wrap">
          <svg className="lb-search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" />
          </svg>
          <input className="lb-search-bar" type="search" placeholder="Articles, guests or cases" aria-label="Search articles, guests or cases" />
        </div>
      </section>

      <ContinueReading />
      <div className={styles.columns}>
        <main id="lbGrid" aria-label="Article list">
          {articles.length === 0 ? (
            <div className="lb-empty" role="status">
              <Engraving className="fb-medallion" seed="carton" motif="carton" focus={0.5} />
              No articles published yet.
              <br />
              Check back soon.
            </div>
          ) : (
            <>
              <div className="lb-card-grid">
                {articles.map((a, idx) => (
                  <ArticleCardV2 key={a.id} a={a} idx={idx} />
                ))}
              </div>
              <FeedLoadMore
                manual
                initialSlugs={articles.map((a) => a.slug)}
                hasMore={hasMore}
              />
            </>
          )}
        </main>
        <aside className={styles.sidebar} aria-label="More to explore">
          <div id="trending"><TrendingStrip days={7} count={5} title="Most read this week" /></div>
          {tags.length > 0 && (
            <section className={styles.topics}>
              <h2>Explore topics</h2>
              <div>
                {tags.map((t) => (
                  <Link key={t} href={`/tag/${encodeURIComponent(t)}`}>{t}</Link>
                ))}
              </div>
              <Link href="/tags">All topics →</Link>
            </section>
          )}
          <nav className={styles.explore} aria-label="More from Amr Elharony">
            <h2>More from Amr</h2>
            <a href={community.companyLinkedin}>Follow on LinkedIn ↗</a>
            <a href={community.books}>Explore Amr’s books ↗</a>
            <Link href="/review-capacity">How many payment cases can a team review?</Link>
            <Link href="/ar/review-capacity" lang="ar" dir="rtl" hrefLang="ar">تمرين بالعربية عن مراجعة المدفوعات</Link>
            <Link href="/archive">Browse the article archive</Link>
            <Link href="/podcast">Fintech Bilinguals podcast</Link>
            <a href="https://amrelharony.com/speaking#sessions">Panels and talks</a>
            <a href="https://bilingualexecutive.amrelharony.com/">The Bilingual Executive series</a>
            <a href="https://agile.amrelharony.com/book">Agile at Work comics</a>
          </nav>
          <ReaderStats />
          <ForYou />
          <CollectionsStrip />
          {articles.length > 0 && <NewsletterSignup />}
        </aside>
      </div>
      <FeedSearch />
    </div>
    </>
  );
}
