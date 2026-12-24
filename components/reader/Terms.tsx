"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { tell } from "@/lib/companion/signals";
import { termById, type Term } from "@/lib/reader/terms";
import ToolGuide from "@/components/ToolGuide";
import { Floating, boxOf, type Box } from "./Floating";
import { articleText, takesTerm } from "./dom";
import { Icon } from "./icons";

/** What a marked term means, to the business and to the people who build it. */
export default function Terms() {
  const [open, setOpen] = useState<{ term: Term; box: Box } | null>(null);
  const from = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const show = (event: Event) => {
      const element = (event.target as Element).closest?.<HTMLElement>(".rd-term");
      const term = element && termById.get(element.dataset.term ?? "");
      if (!term) return;
      const content = articleText();
      if (content?.contains(element) && takesTerm(event, content, element)) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
      } else if (!getSelection()?.isCollapsed) return;
      from.current = element;
      tell({ type: "term", name: term.name });
      setOpen({ term, box: boxOf(element.getBoundingClientRect()) });
    };
    document.addEventListener("click", show);
    document.addEventListener("keydown", show);
    return () => {
      document.removeEventListener("click", show);
      document.removeEventListener("keydown", show);
    };
  }, []);
  const shut = useCallback(() => {
    setOpen(null);
    from.current?.focus({ preventScroll: true });
  }, []);
  if (!open) return null;
  const { term, box } = open;
  return (
    <Floating key={term.id} box={box} label={term.name} onClose={shut}>
      <div className="rd-meaning">
        <div className="rd-panel-head">
          {/* In a walk through he stands beside the page already. */}
          {!document.querySelector("dialog.rd-walk[open]") && <ToolGuide event={{ tool: "term", name: term.name }} />}
          <h2>{term.name}</h2>
          <button type="button" aria-label="Close" data-focus="" onClick={shut}><Icon name="close" /></button>
        </div>
        <dl>
          <div><dt>In business</dt><dd>{term.business}</dd></div>
          <div><dt>In technology</dt><dd>{term.technology}</dd></div>
        </dl>
        <Link className="rd-text-button" href={`/search?q=${encodeURIComponent(term.name)}`} prefetch={false}>Articles about it</Link>
        <button type="button" className="rd-text-button" onClick={() => {
          setOpen(null);
          document.querySelector<HTMLElement>("dialog.rd-walk [aria-label='Back to the article']")?.click();
          window._openMascotChat?.(`What does ${term.name} mean for my work?`);
        }}>Ask Amr</button>
      </div>
    </Floating>
  );
}
