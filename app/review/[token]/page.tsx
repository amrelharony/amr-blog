import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import When from "@/components/admin/When";
import ReviewComments from "@/components/ReviewComments";
import { serviceOrNull } from "@/lib/admin/health-read";
import { readLink } from "@/lib/admin/review-link";
import { openReview, type Review } from "@/lib/admin/reviews";
import { author } from "@/lib/community";
import { readingTime } from "@/lib/format";
import { logEvent } from "@/lib/log";
import { renderArticleHtml } from "@/lib/markdown/parse";
import { sentences } from "@/lib/reader/narration";
import "@/app/reader.css";
import "./review.css";

export const metadata: Metadata = {
  title: "Draft for review",
  robots: { index: false, follow: false },
  // The address is the key to the draft, so it must not travel along with a link out of it.
  referrer: "no-referrer",
};
export const dynamic = "force-dynamic";

/** Only the server can look behind a link: a draft is closed to everyone but the author and the service key. */
async function behind(link: string): Promise<Review | { state: "closed" }> {
  const service = serviceOrNull();
  if (!service) {
    logEvent("review.failed", { message: "SUPABASE_SERVICE_ROLE_KEY is not set" });
    return { state: "closed" };
  }
  const read = readLink(link);
  if (!read) return { state: "unknown" };
  const review = await openReview(service, read.token, read.fits);
  if (review.state === "failed") logEvent("review.failed", { message: review.why });
  return review;
}

/** The marker gives this page the site's colours and layout (app/editorial.css); the header that usually carries it stays away from private pages. */
const Frame = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <>
    <div data-amr-network="community" hidden />
    <main className={`lb-wrap rd-page rv ${className}`}>
      <Link className="rv-brand" href="/">Fintech Bilinguals</Link>
      <div id="main-content" tabIndex={-1} className="lb-skip-target" />
      {children}
    </main>
  </>
);

const Sorry = ({ title, children }: { title: string; children: ReactNode }) => (
  <Frame className="rv-sorry">
    <h1 className="lb-article-h1">{title}</h1>
    <p>{children}</p>
    <p><Link href="/">Read the published articles</Link></p>
  </Frame>
);

export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token: link } = await params; // with its signature
  const review = await behind(link);

  if (review.state === "unknown") return <Sorry title="There is no draft behind this link">Check that the whole link was copied. If it was, ask the person who sent it to you for a new one.</Sorry>;
  if (review.state === "ended") return <Sorry title="This review link has ended">{review.ends ? <>It worked until <When at={review.ends} as="moment" />. </> : null}Ask the person who sent it to you for a new one if you would still like to read the draft.</Sorry>;
  if (review.state === "closed") return <Sorry title="The draft can’t be shown right now">Your link may be fine, but this site is not set up to open private drafts at the moment. Please tell the person who sent it to you.</Sorry>;
  if (review.state === "failed") return <Sorry title="The draft can’t be shown right now">The site could not read it, and that is not your link’s fault. Try again in a few minutes, and tell the person who sent it to you if it stays like this.</Sorry>;

  const { draft, ends, remarks } = review;
  const points = sentences(draft.summary).map(({ start, end }) => draft.summary.slice(start, end));
  return (
    <Frame>
      <aside className="rv-note" aria-label="About this page">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={draft.live ? "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.300l2.800 2.700L16 9.500" : "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"} />
        </svg>
        <p>
          {draft.live
            ? <><b>This article is live now.</b> You can also <Link href={`/p/${draft.slug}`}>read it on the site</Link>.</>
            : <><b>This is a private draft.</b> It is not published, and only people with this link can read it.</>}
          {" "}The link works until <When at={ends} as="moment" />.
        </p>
        <a href="#feedback">Leave feedback</a>
      </aside>

      <article className="lb-article">
        <header className="lb-article-header">
          <h1 className="lb-article-h1">{draft.title || "Untitled draft"}</h1>
          {draft.excerpt && <p className="lb-article-excerpt">{draft.excerpt}</p>}
          <div className="lb-article-meta">
            <span>By {author.name}</span>
            {draft.content.trim() && <span>{readingTime(draft.content)}</span>}
          </div>
        </header>
        <div className="rd-column">
          {points.length > 0 && (
            <aside className="lb-tldr" aria-label="Key takeaways">
              <div className="lb-tldr-label">Key takeaways</div>
              <ul className="lb-tldr-body">{points.map((point, i) => <li key={i}>{point}</li>)}</ul>
            </aside>
          )}
          {draft.content.trim()
            ? <div className="lb-content has-dropcap" dangerouslySetInnerHTML={{ __html: renderArticleHtml(draft.content) }} />
            : <p className="rv-blank">There is no text in this draft yet.</p>}
        </div>
      </article>

      <ReviewComments link={link} initial={remarks} />
    </Frame>
  );
}
