import { collectionMetadata } from "@/lib/community";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Exhibit } from "@/components/Exhibit";
import SearchPageClient from "@/components/SearchPageClient";

export const metadata: Metadata = {
  ...collectionMetadata("/search", "Search articles and notes",
    "Search Amr Elharony’s articles and short notes on banking, technology and agile delivery."),
  robots: { index: false, follow: true },
};

export default function SearchPage() {
  return (
    <div className="lb-wrap" style={{ maxWidth: 900 }}>
      <nav className="lb-nav" role="navigation" aria-label="Blog navigation">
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

      <header className="lb-feed-header fb-head lb-reveal">
        <Exhibit className="fb-plate-low" seed="search" motif="lens" />
        <h1 className="lb-feed-title" style={{ fontSize: "clamp(28px, 5vw, 48px)" }}>
          Search
        </h1>
        <div className="lb-feed-line" aria-hidden="true" />
      </header>

      {/* useSearchParams (inside the client) requires a Suspense boundary. */}
      <Suspense fallback={null}>
        <SearchPageClient />
      </Suspense>
    </div>
  );
}
