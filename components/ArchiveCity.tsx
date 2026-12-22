"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MonthGroup } from "@/lib/archive";
import type { City } from "@/lib/scene/city";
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
  const years = [...new Set(months.map((m) => m.year))].sort((a, b) => b - a);

  const start = useCallback(async (element: HTMLCanvasElement, still: boolean): Promise<City | null> => {
    const { createCity } = await import("@/lib/scene/city");
    const list = (box: HTMLElement | null) => [...(box?.children ?? [])] as HTMLElement[];
    return createCity(element, {
      still, months, onHover: setPicked, onOpen: () => tip.current?.click(),
      labels: { months: list(monthLabels.current), years: list(yearLabels.current), tip: tip.current },
    });
  }, [months]);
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
  const month = months[picked];
  return (
    <div className={styles.figure} aria-hidden="true">
      <div className={`${styles.view} ${years.length > 1 ? styles.city : styles.street}`}>
        <canvas ref={canvas} className="fb-scene" />
        <div ref={monthLabels} className={styles.months}>{MONTHS.map((m) => <span key={m}>{m.slice(0, 3)}</span>)}</div>
        <div ref={yearLabels} className={styles.years}>{years.length > 1 && years.map((y) => <span key={y}>{y}</span>)}</div>
        <Link ref={tip} className={styles.tip} data-on={month ? "" : undefined} href={month ? hrefOf(month) : "/archive"} tabIndex={-1} prefetch={false}>
          {month && <span><b>{articles(month.count)}</b><small>{MONTHS[month.month]} {month.year}</small></span>}
        </Link>
      </div>
      <p className={styles.key}>
        <span data-ink="tech">Technology and fintech</span>
        <span data-ink="business">Business and leadership</span>
        <span>One window is one article</span>
      </p>
    </div>
  );
}
