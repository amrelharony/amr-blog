import { SITE as siteUrl, author } from "@/lib/community";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./blog.css";
import "./amr.css";
import "./editorial.css";
import "./engraving.css";
import DeferredStyles from "@/components/DeferredStyles";
import SiteControls from "@/components/SiteControls";
import HolidayEngine from "@/components/HolidayEngine";
import Mascot from "@/components/Mascot";
import Tide from "@/components/Tide";
import ThemeManager from "@/components/ThemeManager";
import PwaRegister from "@/components/PwaRegister";
import { PREFS_SCRIPT } from "@/lib/reader/prefs";

// Keep first paint in sync with the public network and lib/theme.ts.
const THEME_SCRIPT = `(function(){var t;try{var m=document.cookie.match(/(?:^|;\\s*)amr_theme=(dark|light|auto)(?:;|$)/);t=m?m[1]:localStorage.getItem("theme")}catch{}var l=t==="light"||(t!=="dark"&&matchMedia("(prefers-color-scheme: light)").matches);document.documentElement.classList.toggle("light-mode",l);document.documentElement.dataset.amrTheme=l?"light":"dark"})();`;

export const metadata: Metadata = {
  authors: [{ name: author.name, url: author.url }],
  robots: { "max-image-preview": "large" },
  metadataBase: new URL(siteUrl),
  title: {
    default: "Fintech Bilinguals — Amr Elharony",
    template: "%s · Fintech Bilinguals",
  },
  description:
    "Speaking both business and tech: deep dives on fintech, agile, and digital transformation by Amr Elharony.",
  alternates: {
    types: {
      "application/rss+xml": "/feed.xml",
      "application/feed+json": "/feed.json",
    },
  },
};

export const viewport: Viewport = { themeColor: "#102329" };

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        {/* First focusable element on every page; each page provides the
            #main-content landing point (visually hidden until focused). */}
        <a href="#main-content" className="lb-skip-link">
          Skip to content
        </a>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT + PREFS_SCRIPT }} />
        <ThemeManager />
        <link rel="stylesheet" href="/amr-network.css" />
        <SiteControls />
        {/* React 19 hoists these <link> tags into <head>. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <DeferredStyles />
        {children}
        <Tide />
        <PwaRegister />
        <HolidayEngine />
        <Mascot />
      </body>
    </html>
  );
}
