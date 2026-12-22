import type { Metadata } from "next";
import Link from "next/link";
import { author, articles, community, podcast, publisher, website } from "@/lib/community";
import styles from "./community.module.css";
import { getFeedArticles } from "@/lib/queries/articles";
import { FEED_PAGE_SIZE } from "@/lib/constants";
import { CATEGORIES } from "@/lib/categories";
import type { ArticleCard } from "@/lib/types";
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
// (/api/db-keepalive, which the LinkedIn action calls hourly). The timer only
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
  const rows = await getFeedArticles(FEED_PAGE_SIZE + 1);
  const hasMore = rows.length > FEED_PAGE_SIZE;
  const articles = hasMore ? rows.slice(0, FEED_PAGE_SIZE) : rows;
  const tags = topTags(articles);

  return (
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
          <p className={styles.summary}>Articles and conversations about the business and technology behind banking.</p>
          <div className={styles.links}>
            <a href={community.companyLinkedin}>Follow on LinkedIn <span aria-hidden="true">↗</span></a>
            <a href={community.books}>Explore Amr’s books <span aria-hidden="true">↗</span></a>
          </div>
        </div>
        <section className={styles.podcast} id="podcast" aria-labelledby="podcast-title">
          <svg className={styles.wave} viewBox="0 0 410 122" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <path d="M-20 68 Q40 -25 109 66 T232 62 T362 64 T480 25" stroke="#7bdac6" strokeOpacity=".36" fill="none" />
            <path d="M-40 81 Q44 -8 110 74 T242 72 T377 63 T470 24" stroke="#7bdac6" strokeOpacity=".24" fill="none" />
            {[14,24,42,19,33,53,29,12,27,38,60,74,52,32,60,96,76,42,19,49,32,18,12,14,30,41,20,13,20,33,56,70,48,22,44,80,93,61,37,60,48,25,15,37,49,27,13].map((h, i) =>
              <path key={i} d={`M${i * 9} ${61 - h / 2}v${h}`} stroke="#74d3bd" strokeOpacity=".7" strokeWidth="3" strokeLinecap="round" />
            )}
          </svg>
          <svg className={styles.mic} width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <circle cx="32" cy="32" r="31" fill="#102f35" stroke="#e7b576" strokeWidth="1.4" />
            <g stroke="#f8deb5" strokeWidth="2.3" strokeLinecap="round">
              <rect x="25" y="13" width="14" height="24" rx="7" />
              <path d="M19 30a13 13 0 0026 0M32 43v7m-6 0h12M25 21h4m-4 5h4m6-5h4m-4 5h4" />
            </g>
          </svg>
          <h2 id="podcast-title"><Link href="/podcast">Podcast episodes →</Link></h2>
          <div className={styles.channels}>
            <a href={community.spotify} aria-label="Listen on Spotify">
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
          <input className="lb-search-bar" type="search" placeholder="Search all articles" aria-label="Search articles" />
        </div>
      </section>

      <ContinueReading />
      <div className={styles.columns}>
        <main id="lbGrid" role="feed" aria-label="Article list">
          {articles.length === 0 ? (
            <div className="lb-empty" role="status">
              <div className="lb-empty-icon">✍️</div>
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
  );
}
