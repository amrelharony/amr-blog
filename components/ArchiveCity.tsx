"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MonthGroup } from "@/lib/archive";
import type { ToolEvent } from "@/lib/companion/tools";
import type { City } from "@/lib/scene/city";
import ToolGuide from "./ToolGuide";
import { useScene } from "./useScene";
import styles from "./scenes.module.css";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const hrefOf = (m: MonthGroup) => `/archive/${m.year}#${MONTHS[m.month].toLowerCase()}`;
const articles = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "article" : "articles"}`;

/**
 * The archive as a 3D city (lib/scene/city.ts). It adds nothing that the lists below it
 * don't also say, so it stays out of the way of keyboards and screen readers, and out of
 * the page where the browser can't draw it.
 */
export default function ArchiveCity({ months }: { months: MonthGroup[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const monthLabels = useRef<HTMLDivElement>(null);
  const yearLabels = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLAnchorElement>(null);
  const [picked, setPicked] = useState(-1);
  // The one before it is what a month is compared with.
  const [before, setBefore] = useState(-1);
  const current = useRef({ index: -1, at: 0 });
  const pick = useCallback((index: number) => {
    setPicked(index);
    const { index: last, at } = current.current, now = performance.now();
    if (index === last) return;
    // One that the pointer only passed over doesn't count.
    if (last >= 0 && now - at > 250) setBefore(last);
    if (index >= 0) current.current = { index, at: now };
  }, []);
  const years = [...new Set(months.map((m) => m.year))].sort((a, b) => b - a);

  const start = useCallback(async (element: HTMLCanvasElement, still: boolean): Promise<City | null> => {
    const { createCity } = await import("@/lib/scene/city");
    const list = (box: HTMLElement | null) => [...(box?.children ?? [])] as HTMLElement[];
    return createCity(element, {
      still, months, onHover: pick, onOpen: () => tip.current?.click(),
      labels: { months: list(monthLabels.current), years: list(yearLabels.current), tip: tip.current },
    });
  }, [months, pick]);
  const { scene, failed } = useScene(canvas, start);

  // The year cards below light up their street.
  useEffect(() => {
    const over = (e: Event) => {
      const card = (e.target as Element).closest?.("a[href^='/archive/']");
      const year = card && canvas.current && !canvas.current.parentElement!.contains(card) ? Number(card.getAttribute("href")!.slice(9, 13)) : null;
      scene.current?.highlight(year);
    };
    const list = canvas.current?.closest(".lb-wrap")?.querySelector(".lb-archive-years");
    const out = () => scene.current?.highlight(null);
    list?.addEventListener("pointerover", over);
    list?.addEventListener("focusin", over);
    list?.addEventListener("pointerleave", out);
    list?.addEventListener("focusout", out);
    return () => {
      list?.removeEventListener("pointerover", over);
      list?.removeEventListener("focusin", over);
      list?.removeEventListener("pointerleave", out);
      list?.removeEventListener("focusout", out);
    };
  }, [scene]);

  if (failed || !months.length) return null;
  const month = months[picked], last = months[before];
  const nameOf = (m: MonthGroup) => `${MONTHS[m.month]} ${m.year}`;
  const event: ToolEvent | null = month ? {
    tool: "archive", month: MONTHS[month.month], year: month.year, count: month.count,
    days: new Date(month.year, month.month + 1, 0).getDate(), rank: months.filter((m) => m.count > month.count).length,
    before: last && { name: nameOf(last), count: last.count },
  } : null;
  return (
    <div className={styles.figure} aria-hidden="true">
      <div className={`${styles.view} ${years.length > 1 ? styles.city : styles.street}`}>
        <canvas ref={canvas} className="fb-scene" />
        <div ref={monthLabels} className={styles.months}>{MONTHS.map((m) => <span key={m}>{m.slice(0, 3)}</span>)}</div>
        <div ref={yearLabels} className={styles.years}>{years.length > 1 && years.map((y) => <span key={y}>{y}</span>)}</div>
        <Link ref={tip} className={styles.tip} data-on={month ? "" : undefined} href={month ? hrefOf(month) : "/archive"} tabIndex={-1} prefetch={false}>
          {month && <span><b>{articles(month.count)}</b><small>{MONTHS[month.month]} {month.year}</small></span>}
        </Link>
        <ToolGuide event={event} fit="scene" side="right" ask={month ? `What did you write about in ${nameOf(month)}?` : "What have you written about over the years?"} />
      </div>
      <p className={styles.key}>
        <span data-ink="tech">Technology and fintech</span>
        <span data-ink="business">Business and leadership</span>
        <span>One window is one article</span>
      </p>
    </div>
  );
}
