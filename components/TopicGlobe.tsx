"use client";
import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { TopicMap } from "@/lib/archive";
import { useScene } from "./useScene";
import styles from "./scenes.module.css";

const hrefOf = (tag: string) => `/tag/${encodeURIComponent(tag)}`;

/**
 * The most used topics on a globe that can be turned (lib/scene/globe.ts). The same
 * topics are links in the list below it, so keyboards and screen readers skip it, and its
 * labels only join the page once there is a globe to put them on.
 */
export default function TopicGlobe({ map }: { map: TopicMap }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const [named, setNamed] = useState(false);
  const most = map.topics[0]?.count ?? 1;

  const start = useCallback(async (element: HTMLCanvasElement, still: boolean) => {
    const { createGlobe } = await import("@/lib/scene/globe");
    flushSync(() => setNamed(true));
    const links = [...(labels.current?.children ?? [])] as HTMLElement[];
    return createGlobe(element, { still, map, labels: links, onOpen: (i) => links[i].click() });
  }, [map]);
  const { failed } = useScene(canvas, start);

  if (failed || map.topics.length < 8) return null;
  return (
    <div className={styles.figure} aria-hidden="true">
      <div className={`${styles.view} ${styles.globe}`}>
        <canvas ref={canvas} className="fb-scene" />
        <div ref={labels} className={styles.topics}>
          {named && map.topics.map(({ tag, count }) => (
            <Link key={tag} href={hrefOf(tag)} prefetch={false} tabIndex={-1} style={{ visibility: "hidden", fontSize: Math.round(12 + 6 * Math.sqrt(count / most)) }}>
              <span>{tag} <small>{count}</small></span>
            </Link>
          ))}
        </div>
      </div>
      <p className={styles.key}>
        <span data-ink="tech">Technology and fintech</span>
        <span data-ink="business">Business and leadership</span>
        <span>Joined topics share articles</span>
      </p>
    </div>
  );
}
