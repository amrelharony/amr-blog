import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./blog.css";
import "./amr.css";
import DeferredStyles from "@/components/DeferredStyles";
import SiteControls from "@/components/SiteControls";
import ParticleBackground from "@/components/ParticleBackground";
import HolidayEngine from "@/components/HolidayEngine";
import Mascot from "@/components/Mascot";
import ThemeManager from "@/components/ThemeManager";
import AmbientColor from "@/components/AmbientColor";
import CustomCursor from "@/components/CustomCursor";
import Intro from "@/components/Intro";
import PwaRegister from "@/components/PwaRegister";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://blog.amrelharony.com";

// Pre-paint theme: set .light-mode on <html> before React hydrates (no flash).
// Default by time-of-day if no saved preference (mirrors the main site).
// Tri-state theme ('auto' | 'light' | 'dark'); 'auto'/unset → time-of-day. Pre-paint, no flash.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('theme');var light;if(t==='light')light=true;else if(t==='dark')light=false;else{var h=new Date().getHours();light=(h>=6&&h<18);}if(light)document.documentElement.classList.add('light-mode');}catch(e){}})();`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Fintech Bilinguals — Amr Elharony",
    template: "%s · Fintech Bilinguals",
  },
  description:
    "Speaking both business and tech: deep dives on fintech, agile, and digital transformation by Amr Elharony.",
  alternates: {
    canonical: "/",
    types: {
      "application/rss+xml": "/feed.xml",
      "application/feed+json": "/feed.json",
    },
  },
};

export const viewport: Viewport = { themeColor: "#06080f" };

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
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <noscript>
          <style dangerouslySetInnerHTML={{ __html: "#blog-intro{display:none!important}" }} />
        </noscript>
        <Intro />
        <ThemeManager />
        <AmbientColor />
        <ParticleBackground />
        {/* React 19 hoists these <link> tags into <head>. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <DeferredStyles />
        {children}
        <PwaRegister />
        <SiteControls />
        <CustomCursor />
        <HolidayEngine />
        <Mascot />
      </body>
    </html>
  );
}
