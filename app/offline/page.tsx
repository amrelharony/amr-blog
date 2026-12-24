import type { Metadata } from "next";
import Engraving from "@/components/Engraving";

// Offline fallback served by public/sw.js when a navigation fails and the page
// isn't in any cache. Static — precached at SW install.
export const metadata: Metadata = {
  title: "Offline",
  robots: { index: false },
};

export default function OfflinePage() {
  return (
    <main id="main-content" tabIndex={-1} className="lb-wrap" style={{ maxWidth: 640, textAlign: "center", paddingTop: 80 }}>
      {/* The scripts that light the plate may not be at hand without a connection. Then this outline stays. */}
      <div className="fb-offline" aria-hidden="true">
        <Engraving className="fb-medallion" seed="offline" motif="plug" focus={0.5} />
        <svg viewBox="0 0 148 148" fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <g stroke="var(--ink-tech)">
            <path d="M0 105c16 1 26-3 36-10" />
            <path d="M34 98l8-19 14-9 13 21-13 9-16 4z" />
            <path d="M63 78l12-7m-6 17l12-7" />
          </g>
          <g stroke="var(--ink-business)">
            <path d="M80 65l14-20 18-1 6 11-8 16-20 14z" />
            <path d="M115 49c12-7 21-10 33-9" />
          </g>
        </svg>
      </div>
      <h1 className="lb-feed-title" style={{ fontSize: "clamp(24px, 5vw, 36px)" }}>
        You’re offline
      </h1>
      <p style={{ color: "var(--sub, #94a3b8)", lineHeight: 1.7, margin: "16px 0 28px" }}>
        This page isn’t available without a connection. Articles you saved to a reading
        list with the 🔖 button are stored for offline reading — find them in your library
        once you’re back online, or retry below.
      </p>
      <p>
        {/* This page is shown at the address that failed, so an empty address asks for it again. */}
        <a
          href=""
          className="lb-nav-back"
          style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
        >
          <i className="fa-solid fa-rotate-right" aria-hidden="true" /> Try again
        </a>
      </p>
    </main>
  );
}
