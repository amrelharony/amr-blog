import Link from "next/link";
import type { Metadata } from "next";
import { author, community, podcast, preview, publisher, website } from "@/lib/community";
import { getEpisodes } from "@/lib/podcast";
import NewsletterSignup from "@/components/NewsletterSignup";
import Conversation from "@/components/Conversation";
import EpisodeList from "./EpisodeList";
import { episodeGuide, guideFor, guideHref, pilotSlugs } from "@/lib/episode-guide";
import styles from "./podcast.module.css";

export const revalidate = 86400;
const title = "Fintech Bilinguals Podcast with Amr Elharony";
const description = "Listen to Amr Elharony interview banking and technology practitioners about AI, data governance, risk and the people behind financial services.";
export const metadata: Metadata = {
  title: { absolute: title }, description,
  alternates: { canonical: community.podcast, types: { "application/rss+xml": community.podcastFeed } },
  openGraph: { type: "website", siteName: community.name, title, description, url: community.podcast, images: [preview] },
  twitter: { card: "summary_large_image", title, description, images: [preview] },
};

export default async function PodcastPage() {
  const feed = await getEpisodes();
  const episodes = feed.length ? feed : episodeGuide.map(({ guest, date, url }) => ({
    title: "Fintech Bilinguals with " + guest, date, url,
  }));
  const structured = {
    "@context": "https://schema.org",
    "@graph": [author, publisher, website, {
      ...podcast,
      episode: episodes.map(e => {
        const guide = guideFor(e);
        return {
        "@type": "PodcastEpisode", name: e.title, datePublished: e.date,
        url: guide && pilotSlugs.has(guide.number) ? community.url.slice(0,-1) + guideHref(guide.number) : e.url,
        partOfSeries: { "@id": podcast["@id"] }, creator: { "@id": author["@id"] },
      }; }),
    }, {
      "@type": "WebPage", name: title, description, url: community.podcast,
      isPartOf: { "@id": website["@id"] }, mainEntity: { "@id": podcast["@id"] },
    }],
  };
  return (
    <main id="main-content" tabIndex={-1} className={"lb-wrap " + styles.show}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }} />
      <Link href="/">← Fintech Bilinguals articles</Link>
      <header>
        <p>Hosted by <a href={author.url} rel="author">Amr Elharony</a></p>
        <h1>Fintech Bilinguals <em>Podcast</em></h1>
        <p>How does a bank decide when an AI system is ready for customers? Who takes responsibility when a model gets it wrong? Amr asks the people making those decisions about the trade-offs behind their work.</p>
        <nav aria-label="Follow the podcast">
          <a href={community.spotify}>Listen on Spotify ↗</a>
          <a href={community.streams}>Watch on YouTube ↗</a>
          <a href="#episodes">Search episodes ↓</a>
          <a href={community.podcastFeed}>Podcast RSS</a>
        </nav>
        <Conversation className={styles.wave} host />
      </header>
      <section id="conversations">
        <h2>Three banking decisions to practise</h2>
        <nav aria-label="Episode guides">
          {episodeGuide.filter(g => pilotSlugs.has(g.number)).map(g =>
            <Link key={g.guid} href={guideHref(g.number)} data-ae-content={"episode-" + g.number}>{g.guest} · {g.topic}</Link>
          )}
        </nav>
        <h2 style={{ marginTop: 36 }}>Two conversations to start with</h2>
        <div className={styles.picks}>
          <article>
            <h3>Is your data ready for AI?</h3>
            <p>Bishoy Sawiris explains how inconsistent records affect predictions and how a data team can show the business value of fixing them.</p>
            <a data-ae-action="listened" data-ae-content="episode-14" href="https://www.youtube.com/watch?v=JE3kBQcxmuQ">Watch with Bishoy Sawiris ↗</a>
          </article>
          <article>
            <h3>What does a risk officer bring to HR?</h3>
            <p>Mariam Borai brings a market risk perspective to a question every bank faces. How should compensation reflect the risks people take?</p>
            <a data-ae-action="listened" data-ae-content="episode-9" href="https://www.youtube.com/watch?v=OiFMbtWgm9Q">Watch with Mariam Borai ↗</a>
          </article>
        </div>
        <p>What happens when more payment records need a second look? Work through a fictional bank’s <Link href="/review-capacity">60-case review exercise</Link> or <Link lang="ar" dir="rtl" hrefLang="ar" href="/ar/review-capacity">اقرأ التمرين بالعربية</Link>.</p>
        <details id="data-quality" className={styles.discussion}>
          <summary>Try a data quality exercise after listening</summary>
          <p>Imagine a bank has two records for the same customer. One lists Cairo as their home city and the other lists Alexandria. A card payment arrives from Alexandria.</p>
          <p>Read about <Link prefetch={false} href="/p/how-credit-card-companies-use-big-data-to-detect-fraud">how card issuers spot unusual activity</Link>. Which detail would you verify before treating the location as unusual?</p>
          <p>Now look at <Link prefetch={false} href="/p/customer-segmentation-in-the-banking-industry">how banks group customers</Link>. If the two records fall into different groups, how would you keep one person from being counted twice?</p>
        </details>
      </section>
      {episodes.length > 0 && (
        <section id="episodes">
          <h2>Find a conversation</h2>
          <EpisodeList episodes={episodes} />
        </section>
      )}
      <section>
        <h2>About the host</h2>
        <p><a href={author.url}>Amr Elharony</a> is a Cairo-based fintech author, speaker and mentor. His books explore how business and technology teams make decisions together.</p>
        <nav aria-label="Explore Amr’s work">
          <a href={community.books}>Books and comics</a>
          <a href="https://amrelharony.com/speaking#sessions">Panels and talks</a>
          <a href={community.companyLinkedin}>Fintech Bilinguals on LinkedIn</a>
        </nav>
      </section>
      <NewsletterSignup />
    </main>
  );
}
