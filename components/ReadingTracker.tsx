"use client";
import { useEffect } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { canReportReading } from "@/lib/reading-reports";
import { ensureAnonSession } from "@/lib/supabase/anon";
import { recordReadingDay } from "@/lib/reader-stats";
import { blockAt, readShare } from "@/lib/reader/progress";
import { articleText, blocksOf } from "./reader/dom";

// Reading-history tracker — ported from Js/blog-reader-data.js. Tracks scroll
// progress + time on an article, persists to localStorage (_lb_reading_history),
// and syncs to the cloud (upsert_reading_progress RPC) every 15s + on exit.
const LS = "_lb_reading_history";
function get(): Record<string, ReadingEntry> {
  try {
    return JSON.parse(localStorage.getItem(LS) || "{}");
  } catch {
    return {};
  }
}
function set(v: Record<string, ReadingEntry>) {
  try {
    localStorage.setItem(LS, JSON.stringify(v));
  } catch {
    // prune to 30 most-recent on quota error
    try {
      const entries = Object.entries(v).sort(
        (a, b) => new Date(b[1].last_read_at || 0).getTime() - new Date(a[1].last_read_at || 0).getTime(),
      );
      localStorage.setItem(LS, JSON.stringify(Object.fromEntries(entries.slice(0, 30))));
    } catch {}
  }
}
interface ReadingEntry {
  slug?: string;
  title?: string;
  cover_image?: string;
  tags?: string[];
  last_read_at: string;
  time_spent: number;
  progress: number;
  completed: boolean;
  /** The paragraph the reader was at, to pick up from there (components/reader/Reader.tsx). */
  at?: number;
}

export default function ReadingTracker({
  articleId,
  slug,
  title,
  coverImage,
  tags,
}: {
  articleId: string;
  slug: string;
  title: string;
  coverImage: string;
  tags?: string[];
}) {
  useEffect(() => {
    let timeSpent = 0;
    let progress = 0;
    const h = get();
    const existing = h[articleId];
    if (existing) {
      timeSpent = existing.time_spent || 0;
      progress = existing.progress || 0;
    }
    h[articleId] = {
      ...(existing || {}),
      slug,
      title,
      cover_image: coverImage || "",
      // Persist tags for the "For You" affinity profile; keep prior tags if a
      // re-read somehow passes none, so the signal is never wiped.
      tags: tags?.length ? tags : existing?.tags || [],
      last_read_at: new Date().toISOString(),
      time_spent: timeSpent,
      progress,
      completed: (existing && existing.completed) || false,
    };
    set(h);
    recordReadingDay();

    const curProgress = () => {
      const text = articleText();
      if (!text) return 0;
      const { top, height } = text.getBoundingClientRect();
      return Math.round(readShare(top, height, window.innerHeight) * 100);
    };
    const curPlace = () => {
      const text = articleText();
      return text ? blockAt(blocksOf(text).map((block) => block.getBoundingClientRect().top), window.innerHeight * 0.42) : -1;
    };

    const tick = setInterval(() => {
      if (document.hidden) return;
      timeSpent++;
      progress = curProgress();
      const hh = get();
      if (hh[articleId]) {
        hh[articleId].time_spent = timeSpent;
        hh[articleId].progress = Math.max(hh[articleId].progress || 0, progress);
        if (progress >= 95) hh[articleId].completed = true;
        // A look at the title alone does not lose the place from last time.
        const place = progress > 0 ? curPlace() : -1;
        if (place > 0) hh[articleId].at = place;
        hh[articleId].last_read_at = new Date().toISOString();
        set(hh);
      }
    }, 1000);

    const sync = async () => {
      // Check on both the timer and exit, before allocating an anonymous ID.
      // A preference can also change while authentication is in flight.
      if (!canReportReading() || !get()[articleId]) return;
      if (!(await ensureAnonSession()) || !canReportReading()) return;
      const e = get()[articleId];
      if (!e) return;
      getBrowserClient().rpc("upsert_reading_progress", {
        p_article_id: articleId,
        p_progress: e.progress || 0,
        p_time_spent: e.time_spent || 0,
        p_completed: e.completed || false,
      }).then(
        () => {},
        () => {},
      );
    };
    const syncTimer = setInterval(sync, 15000);

    return () => {
      clearInterval(tick);
      clearInterval(syncTimer);
      const hh = get();
      if (hh[articleId]) {
        const p = curProgress();
        hh[articleId].progress = Math.max(hh[articleId].progress || 0, p);
        hh[articleId].time_spent = timeSpent;
        if (p >= 95) hh[articleId].completed = true;
        set(hh);
      }
      sync();
    };
  }, [articleId, slug, title, coverImage, tags]);

  return null;
}
