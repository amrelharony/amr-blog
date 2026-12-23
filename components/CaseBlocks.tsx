"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import ToolGuide from "./ToolGuide";
import { useScene } from "./useScene";
import styles from "./scenes.module.css";

/**
 * Both days of the review case as stacks of minutes (lib/scene/caseload.ts), above the
 * bars and the table that hold the same numbers for everyone.
 */
export default function CaseBlocks({ cases, first, more, exceptions, rtl, days, minutes }: {
  cases: number;
  first: number;
  more: number;
  exceptions: number[];
  rtl: boolean;
  /** What stands under each day. */
  days: string[];
  /** "3 minutes" and "11 minutes" in the reader's language. */
  minutes: [ordinary: string, exception: string];
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState<-1 | 0 | 1>(-1);
  // Whoever opens the answer below has worked it out.
  const [solved, setSolved] = useState(false);
  useEffect(() => {
    const answer = canvas.current?.closest("article")?.querySelector("aside details");
    const toggled = () => setSolved((answer as HTMLDetailsElement).open);
    answer?.addEventListener("toggle", toggled);
    return () => answer?.removeEventListener("toggle", toggled);
  }, []);
  // Numbers, so a new array with the same days doesn't restart the scene.
  const [monday, tuesday] = exceptions;

  const start = useCallback(async (element: HTMLCanvasElement, still: boolean) => {
    const { createCaseload } = await import("@/lib/scene/caseload");
    return createCaseload(element, {
      still, cases, first, more, exceptions: [monday, tuesday], rtl, onHover: setKind,
      labels: { days: [...(labels.current?.children ?? [])] as HTMLElement[], tip: tip.current },
    });
  }, [cases, first, more, monday, tuesday, rtl]);
  const { failed } = useScene(canvas, start);

  if (failed) return null;
  return (
    <div className={`${styles.view} ${styles.caseload}`} aria-hidden="true">
      <canvas ref={canvas} className="fb-scene" />
      <div ref={labels} className={styles.days}>{days.map((day) => <span key={day}><span>{day}</span></span>)}</div>
      <div ref={tip} className={styles.tip} data-on={kind >= 0 ? "" : undefined}>{kind !== -1 && <span><b>{minutes[kind]}</b></span>}</div>
      <ToolGuide event={kind >= 0 ? { tool: "cases", did: kind ? "exception" : "first" } : solved ? { tool: "cases", did: "answer" } : null}
        fit="scene" side={rtl ? "right" : "left"} ask={rtl ? undefined : "How do I plan review time when some cases take longer?"} />
    </div>
  );
}
