"use client";
// The article's own figure, as a still. The live one is lit again on every scroll and
// every move of the pointer, which thirty at once would make the whole list pay for. So
// each is engraved once, when its row comes near the screen, and its picture is kept.
import { useEffect, useRef, useState } from "react";
import Engraving from "@/components/Engraving";
import { onTheme } from "@/lib/scene/theme";

const KEEP = 180;
const kept = new Map<string, HTMLCanvasElement>();
// The inks and the paper follow these two classes, see lib/scene/theme.ts.
const nameOf = (slug: string) => `${["light-mode", "lb-sepia"].filter((c) => document.documentElement.classList.contains(c))} ${slug}`;

// One at a time from the top of the screen down, with a pause in between for whatever
// the reader is doing. One that never finishes, since its row went away, loses its turn.
const queue = new Map<HTMLElement, () => void>();
let working = false;
let late: ReturnType<typeof setTimeout>;
const next = () => {
  clearTimeout(late);
  const place = (el: HTMLElement) => { const y = el.getBoundingClientRect().top; return y < -46 ? innerHeight - y : y; };
  const [el] = [...queue.keys()].map((el) => [el, place(el)] as const).sort((a, b) => a[1] - b[1])[0] ?? [];
  const run = el && queue.get(el);
  working = !!run;
  if (!run) return;
  queue.delete(el);
  late = setTimeout(next, 1200);
  run();
};
const line = (el: HTMLElement, run: () => void) => {
  queue.set(el, run);
  if (working) return;
  working = true;
  setTimeout(next);
};

export default function Plate({ slug }: { slug: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const still = useRef<HTMLCanvasElement>(null);
  const [making, setMaking] = useState(false);

  useEffect(() => {
    const el = box.current, to = still.current;
    if (!el || !to) return;
    let near = false;
    const want = () => {
      const had = kept.get(nameOf(slug));
      if (had) show(had, to);
      else if (near) line(el, () => setMaking(true));
    };
    want();
    const io = new IntersectionObserver((seen) => {
      near = seen[seen.length - 1].isIntersecting;
      if (near) want();
      else queue.delete(el);
    }, { rootMargin: "200px" });
    io.observe(el);
    const offTheme = onTheme(want);
    return () => {
      io.disconnect();
      offTheme();
      queue.delete(el);
    };
  }, [slug]);

  useEffect(() => {
    const el = box.current, to = still.current;
    if (!making || !el || !to) return;
    let over = false;
    const finish = () => {
      if (over) return;
      over = true;
      setTimeout(next, 24);
    };
    const take = () => {
      const live = el.querySelector<HTMLCanvasElement>(".fb-plate canvas[data-drawn]");
      if (!live || over) return;
      const copy = document.createElement("canvas");
      show(live, copy);
      kept.set(nameOf(slug), copy);
      if (kept.size > KEEP) kept.delete(kept.keys().next().value!);
      show(copy, to);
      setMaking(false);
      finish();
    };
    const drawn = new MutationObserver(take);
    drawn.observe(el, { subtree: true, attributes: true, attributeFilter: ["data-drawn"] });
    take();
    return () => {
      drawn.disconnect();
      finish();
    };
  }, [making, slug]);

  return <span ref={box} className="ar-plate" aria-hidden="true"><canvas ref={still} />{making && <Engraving seed={slug} />}</span>;
}

function show(from: HTMLCanvasElement, to: HTMLCanvasElement) {
  to.width = from.width;
  to.height = from.height;
  to.getContext("2d")?.drawImage(from, 0, 0);
  to.dataset.drawn = "";
}
