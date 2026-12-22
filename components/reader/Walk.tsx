"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import Engraving from "@/components/Engraving";
import type { AmrController } from "@/components/Mascot";
import { useScene } from "@/components/useScene";
import type { Motif } from "@/lib/engraving";
import { cards } from "@/lib/reader/cards";
import type { Turntable } from "@/lib/scene/exhibit";
import type { TocItem } from "@/lib/toc";
import { articleText, blocksOf, offsetOf } from "./dom";
import { Icon } from "./icons";
import type { Narration } from "./useNarration";

export interface Upcoming { slug: string; title: string }

interface Page {
  part: number;
  start: number;
  end: number;
  first: HTMLElement;
  last: HTMLElement;
}

/** Sizes of the text, largest first. The largest that fits is used. */
const LARGE = [34, 31, 28, 25, 23, 21], SMALL = [26, 24, 22, 20, 19, 18];
const LARGE_COVER = [24, 22, 20, 18, 16], SMALL_COVER = [26, 24, 22, 20, 19, 18, 17, 16];

function paginate(content: HTMLElement): Page[] {
  const blocks = blocksOf(content);
  const pieces = blocks.map((block) => ({
    level: block.tagName === "H2" ? 2 : block.tagName === "H3" ? 3 : 0,
    words: (block.textContent ?? "").split(/\s+/).filter(Boolean).length,
  }));
  return cards(pieces).filter(({ from, to }) => pieces.slice(from, to).some(({ words }) => words)).map(({ part, from, to }) => ({
    part, first: blocks[from], last: blocks[to - 1], start: offsetOf(content, blocks[from], 0),
    end: offsetOf(content, blocks[to - 1], blocks[to - 1].childNodes.length),
  }));
}

/** The article's own markup for a page, so that links, highlights and terms come along. */
function copyOf({ first, last }: Page): DocumentFragment {
  const range = document.createRange();
  range.setStartBefore(first);
  range.setEndAfter(last);
  const copy = range.cloneContents();
  copy.querySelectorAll(".fb-vignette, hr").forEach((element) => element.remove());
  copy.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
  copy.querySelectorAll("[data-now]").forEach((element) => element.removeAttribute("data-now"));
  copy.querySelectorAll("mark").forEach((element) => element.removeAttribute("tabindex"));
  return copy;
}

function Figure({ seed, motif, beatRef }: { seed: string; motif: Motif; beatRef: { current: (() => void) | null } }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const start = useCallback(async (element: HTMLCanvasElement, still: boolean) => {
    const { createExhibit } = await import("@/lib/scene/exhibit");
    return createExhibit(element, still, seed, motif);
  }, [seed, motif]);
  const { scene, failed } = useScene<Turntable>(canvas, start);
  useEffect(() => {
    beatRef.current = () => scene.current?.nudge();
    return () => { beatRef.current = null; };
  }, [beatRef, scene]);
  return (
    <Engraving className="rd-walk-plate" seed={seed} motif={motif}>
      {!failed && <canvas ref={canvas} className="fb-scene fb-turntable" />}
    </Engraving>
  );
}

/** Amr beside the figure. He talks while the article is read and listens while it is not. */
function Presenter({ talking, line, done }: { talking: boolean; line: number; done: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const amr = useRef<AmrController | null>(null);
  useLayoutEffect(() => {
    if (!host.current || !window.AmrSprite) return;
    const sprite = window.AmrSprite.mount(host.current, { assets: "/amr/", site: "blog", inline: true });
    amr.current = sprite;
    return () => {
      sprite.destroy();
      amr.current = null;
    };
  }, []);
  useEffect(() => {
    if (done) amr.current?.react("thanks");
    else if (talking) amr.current?.react(line % 5 === 3 ? "nod" : "talk");
    else amr.current?.react("rest");
  }, [talking, line, done]);
  return <div ref={host} className="rd-presenter" aria-hidden="true" />;
}

/**
 * A walk through the article on the whole screen: one part at a time, each with a figure
 * of its own that turns in 3D, read aloud or at the reader's pace. The page behind keeps
 * up, so that the reader's place is the same after leaving.
 */
export default function Walk({ title, points, slug, items, figures, narration, next, top, onClose }: {
  title: string;
  points: string[];
  slug: string;
  items: TocItem[];
  figures: Motif[];
  narration: Narration;
  next: Upcoming | null;
  /** Start with the cover and not where the reader is. */
  top: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const beat = useRef<(() => void) | null>(null);
  // Made once: nothing on the page moves its paragraphs while this is open.
  const [pages] = useState<Page[]>(() => {
    const content = articleText();
    return content ? paginate(content) : [];
  });
  const { status, offset, follow, seek, start, supported } = narration;
  const playing = status === "playing";
  // -1 is the cover and pages.length the end.
  const [at, setAt] = useState(() => {
    if (offset >= 0) return Math.max(0, pages.findIndex((page) => offset < page.end));
    if (top) return -1;
    return pages.findLastIndex(({ first }) => first.getBoundingClientRect().top < innerHeight * 0.45);
  });
  const [back, setBack] = useState(false);
  const page = pages[at] as Page | undefined;
  const done = at >= pages.length;

  const labels = useMemo(() => {
    const names = [...(articleText()?.querySelectorAll("h2") ?? [])].map(({ id }) => items.find((item) => item.id === id)?.text ?? "");
    return [...new Set(pages.map(({ part }) => part))].map((part) => {
      const from = pages.findIndex((other) => other.part === part);
      return { part, from, count: pages.filter((other) => other.part === part).length, name: part ? names[part - 1] || `Part ${part}` : "Opening" };
    });
  }, [items, pages]);

  const go = useCallback((to: number, spoken = false) => {
    const target = Math.max(-1, Math.min(pages.length, to));
    setBack(target < at);
    setAt(target);
    if (!spoken && pages[target] && status !== "off") seek(pages[target].start);
  }, [at, pages, status, seek]);

  // The voice turns the pages.
  const heard = useRef(offset);
  useEffect(() => {
    const before = heard.current;
    heard.current = offset;
    if (offset < 0) {
      if (before >= 0 && before >= (pages.at(-1)?.start ?? Infinity) && at === pages.length - 1) go(pages.length, true);
      return;
    }
    if (offset === before) return;
    const now = pages.findIndex(({ end }) => offset < end);
    if (now >= 0 && now !== at) go(now, true);
  }, [offset, pages, at, go]);

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  // The text as large as it fits.
  useLayoutEffect(() => {
    const box = text.current;
    if (!box) return;
    if (page) box.replaceChildren(copyOf(page));
    const fit = () => {
      const own = page ? parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--rd-size")) || 0 : 0;
      const wide = innerWidth > 860;
      for (const size of page ? wide ? LARGE : SMALL : wide ? LARGE_COVER : SMALL_COVER) {
        box.style.fontSize = `${Math.max(size, own)}px`;
        if (box.scrollHeight <= box.clientHeight) break;
      }
    };
    fit();
    box.scrollTop = 0;
    // The button or page that had the keyboard may be gone.
    if (!dialog.current?.contains(document.activeElement)) box.focus({ preventScroll: true });
    const sizer = new ResizeObserver(fit);
    sizer.observe(stage.current!);
    if (page) {
      follow({ root: box, start: page.start, end: page.end }, () => beat.current?.());
      page.first.scrollIntoView({ block: "center", behavior: "instant" });
    }
    return () => {
      sizer.disconnect();
      follow(null);
    };
  }, [at, page, follow]);
  // Having walked to the end is having read it.
  useEffect(() => {
    if (done) pages.at(-1)?.last.scrollIntoView({ block: "center", behavior: "instant" });
  }, [done, pages]);

  const play = () => {
    if (status !== "off") narration.toggle();
    else {
      if (!page) go(0, true);
      start((page ?? pages[0])?.start ?? 0);
    }
  };

  const swipe = useRef<{ x: number; y: number } | null>(null);
  const inside = page && playing && offset >= page.start ? (offset - page.start) / Math.max(1, page.end - page.start) : 0;
  const reached = done ? pages.length : at + (playing ? inside : at < 0 ? 0 : 1);
  const label = page && labels.find(({ part }) => part === page.part);

  return (
    <dialog ref={dialog} className="rd-walk" aria-label={`Walk through: ${title}`} onCancel={(event) => {
      event.preventDefault();
      onClose();
    }} onKeyDown={(event) => {
      const target = event.target as HTMLElement;
      if (event.metaKey || event.ctrlKey || event.altKey || target.closest(".rd-floating")) return;
      if (event.key === "ArrowRight" || event.key === "PageDown") go(at + 1);
      else if (event.key === "ArrowLeft" || event.key === "PageUp") go(at - 1);
      else if (event.key === " " && supported && !target.closest("button, a, [role=button]")) play();
      else return;
      event.preventDefault();
    }}>
      <header className="rd-walk-top">
        <ol>
          {labels.map(({ part, from, count, name }) => (
            <li key={part} style={{ "--share": count } as CSSProperties}>
              <button type="button" aria-label={name} title={name} aria-current={label?.part === part ? "step" : undefined} onClick={() => go(from)}>
                <span><i style={{ transform: `scaleX(${Math.min(1, Math.max(0, (reached - from) / count))})` }} /></span>
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className="rd-round" aria-label="Back to the article" title="Back to the article" onClick={onClose}><Icon name="close" /></button>
      </header>

      <div ref={stage} className="rd-walk-stage" data-kind={page ? "page" : done ? "end" : "cover"}
        onTouchStart={({ touches, target }) => {
          swipe.current = touches.length === 1 && !(target as Element).closest("canvas") ? { x: touches[0].clientX, y: touches[0].clientY } : null;
        }}
        onTouchEnd={({ changedTouches }) => {
          if (!swipe.current || !getSelection()?.isCollapsed) return;
          const x = changedTouches[0].clientX - swipe.current.x, y = changedTouches[0].clientY - swipe.current.y;
          if (Math.abs(x) > 48 && Math.abs(x) > Math.abs(y) * 1.6) go(at + (x < 0 ? 1 : -1));
          swipe.current = null;
        }}>
        <div className="rd-walk-figure">
          <Figure key={figures[page?.part ?? 0]} seed={slug} motif={figures[page?.part ?? 0] ?? "peel"} beatRef={beat} />
          <Presenter talking={playing} line={narration.index} done={done} />
        </div>
        {page ? (
          <div key={at} ref={text} className="rd-walk-text" data-back={back || undefined} tabIndex={0} role="group" aria-label={label?.name} />
        ) : done ? (
          <div key="end" ref={text} className="rd-walk-text rd-walk-end" tabIndex={-1}>
            <p className="rd-walk-over">You reached the end</p>
            <h2>{title}</h2>
            {next && (
              <Link className="rd-walk-next" href={`/p/${next.slug}`} prefetch={false}>
                <Engraving seed={next.slug} />
                <span><small>Read next</small>{next.title}</span>
              </Link>
            )}
            <div className="rd-walk-choices">
              <button type="button" onClick={() => go(-1)}>Start again</button>
              <button type="button" onClick={onClose}>Back to the article</button>
            </div>
          </div>
        ) : (
          <div key="cover" ref={text} className="rd-walk-text rd-walk-cover" tabIndex={-1}>
            <h2>{title}</h2>
            {points.length > 0 && <ul>{points.map((point) => <li key={point}>{point}</li>)}</ul>}
            <div className="rd-walk-choices">
              {supported && <button type="button" className="rd-primary" onClick={play}><Icon name="play" />Play it to me</button>}
              <button type="button" onClick={() => go(0)}>Read it myself</button>
            </div>
          </div>
        )}
      </div>

      {at >= 0 && <footer className="rd-walk-foot">
        <p>{label ? <><b>{label.name}</b><span>{at + 1} of {pages.length}</span></> : null}</p>
        <div>
          <button type="button" className="rd-round" aria-label="Back" onClick={() => go(at - 1)}><Icon name="left" size={24} /></button>
          {supported && (
            <button type="button" className="rd-round rd-primary" aria-label={playing ? "Pause" : "Read aloud"} onClick={play}>
              <Icon name={playing ? "pause" : "play"} size={24} />
            </button>
          )}
          <button type="button" className="rd-round" aria-label="Next" aria-disabled={done || undefined} onClick={() => go(at + 1)}><Icon name="right" size={24} /></button>
        </div>
        <p aria-hidden="true">{!done && supported && status !== "off" ? `${Math.max(1, Math.ceil(narration.secondsLeft / 60))} min left` : ""}</p>
      </footer>}
    </dialog>
  );
}
