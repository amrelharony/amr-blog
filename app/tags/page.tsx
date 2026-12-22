import { collectionMetadata } from "@/lib/community";
import type { Metadata } from "next";
import Link from "next/link";
import { getAllPublishedTagRows } from "@/lib/queries/articles";
import { topicDirectory } from "@/lib/archive";
import { TopicLinks } from "@/components/DiscoveryLinks";

export const revalidate = 3600;

export const metadata: Metadata = {
  ...collectionMetadata("/tags", "Article topics",
    "Explore topics from Amr Elharony’s articles on banking, fintech, software and leadership."),
};

export default async function TagsPage() {
  const rows = await getAllPublishedTagRows();
  const { total, shared, direct } = topicDirectory(rows);

  return (
    <div className="lb-wrap" style={{ maxWidth: 900 }}>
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

      {/* Skip-link landing point (app/layout.tsx renders the link itself). */}
      <div id="main-content" tabIndex={-1} className="lb-skip-target" />

      <header className="lb-feed-header lb-reveal">
        <h1 className="lb-feed-title" style={{ fontSize: "clamp(28px, 5vw, 48px)" }}>
          <i className="fa-solid fa-tags" aria-hidden="true" style={{ marginRight: 14, opacity: 0.85 }} />
          Topics
        </h1>
        <p className="lb-feed-sub">
          {total.toLocaleString()} {total === 1 ? "topic" : "topics"}
        </p>
        <div className="lb-feed-line" aria-hidden="true" />
      </header>

      <main className="lb-topics" aria-label="All topics">
        {total ? <TopicLinks shared={shared} direct={direct} /> : (
          <div className="lb-empty" role="status">
            <div className="lb-empty-icon">🏷️</div>
            No topics yet.
          </div>
        )}
      </main>
    </div>
  );
}
