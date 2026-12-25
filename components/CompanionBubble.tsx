"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import type { Line } from "./useCompanion";

/** Opens the walk through of the article on the page (components/reader/Reader.tsx). */
export const WALK = "amr:walk";
/** Has him draw an article (components/useCompanion.ts). */
export const PICK = "amr:pick";
/** Opens the search of the site (components/CommandPalette.tsx). */
export const SEARCH = "amr:search";

/** What Amr says beside himself. It goes by itself, but not while it is being read. */
export default function CompanionBubble({ line, onGone }: { line: Line; onGone: (closed?: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const { text, act, other } = line;
  useEffect(() => {
    let left = act ? 14_000 : 5_500;
    const timer = window.setInterval(() => {
      if (document.hidden || box.current?.matches(":hover, :focus-within")) return;
      left -= 500;
      if (left <= 0) onGone();
    }, 500);
    return () => window.clearInterval(timer);
  }, [act, onGone]);

  return (
    <div ref={box} className="amr-bubble" role="group" aria-label="Amr says" onKeyDown={(event) => {
      if (event.key === "Escape") onGone(true);
    }}>
      <p>{text}</p>
      {[act, other].map((choice) => choice && ("href" in choice
        ? <Link key={choice.label} className="amr-act" href={choice.href} prefetch={false} onClick={() => onGone()}>{choice.label}</Link>
        : <button key={choice.label} type="button" className="amr-act" onClick={() => {
          onGone();
          if ("topic" in choice) window._openMascotChat?.(choice.topic);
          else if ("pick" in choice) window.dispatchEvent(new Event(PICK));
          else window.dispatchEvent(new Event(WALK));
        }}>{choice.label}</button>))}
      <button type="button" className="amr-hush" aria-label="Close" onClick={() => onGone(true)}>
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </div>
  );
}
