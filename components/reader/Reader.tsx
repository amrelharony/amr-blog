"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import type { TocItem } from "@/lib/toc";
import { clip, passagesMarkdown } from "@/lib/reader/passages";
import { blockAt, readShare, worthResuming } from "@/lib/reader/progress";
import { READER_KEYS } from "@/lib/reader-data";
import { articleText, blocksOf, bring, copyText, marksOf } from "./dom";
import { Icon } from "./icons";
import Passages from "./Passages";
import Settings from "./Settings";
import { useHighlights } from "./useHighlights";
import { useNarration, type Narration } from "./useNarration";
import { usePrefs } from "./usePrefs";

type Panel = "contents" | "settings" | "highlights";
const RATES = [0.8, 1, 1.2, 1.5, 1.75, 2];

const Shared = createContext<{ items: TocItem[]; section: number; narration: Narration; minutes: number; go: (id: string) => void; thread: (element: HTMLElement | null) => void } | null>(null);
const useShared = () => useContext(Shared)!;

function Contents({ onGo }: { onGo?: () => void }) {
  const { items, section, go } = useShared();
  return (
    <ol className="rd-contents">
      {items.map(({ id, text, depth }, i) => (
        <li key={id} data-depth={depth} data-read={i < section || undefined}>
          <a href={`#${id}`} aria-current={i === section ? "location" : undefined} onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey) return;
            event.preventDefault();
            go(id);
            onGo?.();
          }}>{text}</a>
        </li>
      ))}
    </ol>
  );
}

/** The contents beside the text, on screens with room for them. */
export function ReaderRail() {
  const { items, section, thread } = useShared();
  const rail = useRef<HTMLElement>(null);
  useEffect(() => {
    const box = rail.current;
    const current = box?.querySelector<HTMLElement>("[aria-current]");
    if (!box || !current || box.scrollHeight <= box.clientHeight) return;
    box.scrollTop = current.offsetTop - box.clientHeight / 2;
  }, [section]);
  if (items.length < 2) return <div className="rd-rail" />;
  return (
    <nav ref={rail} className="rd-rail" aria-label="In this article">
      <p>In this article</p>
      <div className="rd-thread">
        <i ref={thread} aria-hidden="true" />
        <Contents />
      </div>
    </nav>
  );
}

export function ListenButton() {
  const { narration, minutes } = useShared();
  if (!narration.supported) return null;
  const { status, toggle } = narration;
  return (
    <button type="button" className="rd-listen" onClick={toggle}>
      <Icon name={status === "playing" ? "pause" : "listen"} size={18} />
      {status === "playing" ? "Pause" : status === "paused" ? "Go on listening" : `Listen, ${minutes} min`}
    </button>
  );
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/**
 * The reading experience around a server-rendered article: where the reader is, the
 * bar of tools, listening, highlights and settings. The text itself is `children` and
 * never renders again.
 */
export default function Reader({ articleId, slug, title, url, minutes, items, children }: {
  articleId: string;
  slug: string;
  title: string;
  url: string;
  minutes: number;
  items: TocItem[];
  children: ReactNode;
}) {
  const [prefs, update] = usePrefs();
  const narration = useNarration(prefs);
  const highlights = useHighlights(articleId);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [section, setSection] = useState(-1);
  const [left, setLeft] = useState(minutes);
  const [away, setAway] = useState(false);
  const [resume, setResume] = useState<{ block: HTMLElement; label: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const dock = useRef<HTMLElement>(null);
  const bar = useRef<HTMLElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const knot = useRef<HTMLElement | null>(null);
  const thread = useCallback((element: HTMLElement | null) => { knot.current = element; }, []);
  const opener = useRef<HTMLElement | null>(null);

  // One listener and one layout read per frame for everything that follows the scroll.
  useEffect(() => {
    const content = articleText();
    if (!content) return;
    let blocks: HTMLElement[] = [], tops: number[] = [], heads: number[] = [], stops: number[] = [];
    let height = 0, frame = 0, now = -1, before = scrollY;
    const measure = () => {
      const top = content.getBoundingClientRect().top;
      height = content.offsetHeight;
      blocks = blocksOf(content);
      tops = blocks.map((block) => block.getBoundingClientRect().top - top);
      heads = items.map(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? top) - top);
      const list = knot.current?.parentElement;
      stops = list ? [...list.querySelectorAll("li")].map((item) => item.offsetTop) : [];
      if (list && stops.length) stops.push(list.offsetHeight);
      follow();
    };
    const follow = () => {
      frame = 0;
      const { top } = content.getBoundingClientRect();
      const share = readShare(top, height, innerHeight);
      if (bar.current) bar.current.style.transform = `scaleX(${share})`;
      if (ring.current) ring.current.style.strokeDashoffset = String(1 - share);
      setLeft(share >= 1 ? 0 : Math.max(1, Math.ceil(minutes * (1 - share))));

      const at = share >= 1 && heads.length ? heads.length - 1 : blockAt(heads, innerHeight * 0.4 - top);
      setSection(at);
      if (knot.current && stops.length) {
        const from = heads[at] ?? 0, to = heads[at + 1] ?? height;
        const within = Math.min(1, Math.max(0, (innerHeight * 0.4 - top - from) / Math.max(1, to - from)));
        const reach = share >= 1 ? stops[stops.length - 1] : at < 0 ? 0 : stops[at] + (stops[at + 1] - stops[at]) * within;
        knot.current.style.setProperty("--reach", `${reach}px`);
      }

      // The paragraph on the reading line, for readers who dim the others. A heading brings the text below it.
      const block = blockAt(tops, innerHeight * 0.42 - top);
      if (block !== now) {
        content.querySelectorAll("[data-now]").forEach((element) => element.removeAttribute("data-now"));
        for (let i = Math.max(0, block); i < blocks.length; i++) {
          blocks[i].dataset.now = "";
          if (!/^H\d$/.test(blocks[i].tagName)) break;
        }
        now = block;
      }

      const moved = scrollY - before;
      if (Math.abs(moved) > 6) {
        setAway(moved > 0 && share > 0 && share < 1);
        before = scrollY;
      }
      if (share > 0.12) setResume(null);
    };
    const scroll = () => { frame ||= requestAnimationFrame(follow); };
    measure();
    const sizer = new ResizeObserver(measure);
    sizer.observe(content);
    addEventListener("scroll", scroll, { passive: true });
    addEventListener("resize", scroll);

    // Read before ReadingTracker writes this visit over it.
    try {
      const entry = JSON.parse(localStorage.getItem(READER_KEYS.history) || "{}")?.[articleId];
      if (!location.hash && scrollY < innerHeight && worthResuming(entry, blocks.length)) {
        const label = items[blockAt(heads, tops[entry.at] + 1)]?.text ?? blocks[entry.at].textContent ?? "";
        setResume({ block: blocks[entry.at], label: clip(label, 60) });
      }
    } catch { /* nothing to pick up */ }

    return () => {
      sizer.disconnect();
      cancelAnimationFrame(frame);
      removeEventListener("scroll", scroll);
      removeEventListener("resize", scroll);
    };
  }, [articleId, items, minutes]);

  const go = useCallback((id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    bring(target);
    history.replaceState(null, "", `#${id}`);
    // The keyboard and screen readers go along.
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }, []);

  const toggle = (which: Panel, from: HTMLElement) => {
    opener.current = from;
    setPanel((open) => open === which ? null : which);
  };
  useEffect(() => {
    if (!panel) return;
    const outside = (event: PointerEvent) => {
      if (!dock.current?.contains(event.target as Node)) setPanel(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setPanel(null);
      opener.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [panel]);

  const shared = useMemo(() => ({ items, section, narration, minutes, go, thread }), [items, section, narration, minutes, go, thread]);
  const { status } = narration;
  const { list } = highlights;
  const rate = prefs.rate ?? 1;
  const reading = left ? `${left} min left` : "Finished";
  const hide = away && !panel && status === "off" && !resume;

  return (
    <Shared.Provider value={shared}>
      <div className="rd-progress" aria-hidden="true"><i ref={bar} /></div>
      {children}

      <section ref={dock} className="rd-dock" aria-label="Reading tools" data-away={hide || undefined}>
        {panel && (
          <div className="rd-panel" id="rd-panel" role="region" aria-labelledby="rd-panel-title">
            <div className="rd-panel-head">
              <h2 id="rd-panel-title">{{ contents: "In this article", settings: "Reading settings", highlights: "Your highlights" }[panel]}</h2>
              <button type="button" aria-label="Close" onClick={() => { setPanel(null); opener.current?.focus(); }}><Icon name="close" /></button>
            </div>
            {panel === "contents" && <Contents onGo={() => setPanel(null)} />}
            {panel === "settings" && <Settings prefs={prefs} update={update} narration={narration} />}
            {panel === "highlights" && (
              <>
                <ol className="rd-list">
                  {list.map((item) => (
                    <li key={item.id} data-color={item.color}>
                      <button type="button" onClick={() => {
                        const content = articleText();
                        const target = content && marksOf(content, item.id)[0];
                        if (target) bring(target, "center");
                        setPanel(null);
                      }}>{clip(item.text, 160)}{item.note && <small>{item.note}</small>}</button>
                      <button type="button" aria-label="Remove highlight" onClick={() => highlights.remove(item.id)}><Icon name="bin" size={18} /></button>
                    </li>
                  ))}
                </ol>
                {list.length ? (
                  <button type="button" className="rd-text-button" onClick={async () => {
                    setCopied(await copyText(passagesMarkdown(title, url, list)));
                    window.setTimeout(() => setCopied(false), 2200);
                  }}>{copied ? "Copied" : "Copy all with notes"}</button>
                ) : <p>Select any words in the article to highlight them.</p>}
                <Link className="rd-text-button" href="/library">Everything you highlighted</Link>
              </>
            )}
          </div>
        )}

        {resume && !panel && status === "off" && (
          <div className="rd-resume">
            <button type="button" onClick={() => { bring(resume.block, "center"); setResume(null); }}>
              <small>Continue where you left off</small>{resume.label}
            </button>
            <button type="button" aria-label="Start from the top" onClick={() => setResume(null)}><Icon name="close" size={18} /></button>
          </div>
        )}

        {narration.failed && <p className="rd-failed" role="alert">This browser could not read the article aloud. Try another voice in the reading settings, or another browser.</p>}
        {status !== "off" && (
          <div className="rd-player" role="group" aria-label="Listening">
            <button type="button" aria-label="Previous sentence" onClick={() => narration.jump(-1)}><Icon name="back" /></button>
            <button type="button" className="rd-primary" aria-label={status === "playing" ? "Pause" : "Go on"} onClick={narration.toggle}>
              <Icon name={status === "playing" ? "pause" : "play"} />
            </button>
            <button type="button" aria-label="Next sentence" onClick={() => narration.jump(1)}><Icon name="next" /></button>
            <button type="button" className="rd-time" aria-label="Show the sentence being read" title="Show the sentence being read" onClick={narration.reveal}>
              {clock(narration.secondsLeft)}
              <span aria-hidden="true"><i style={{ transform: `scaleX(${narration.index / Math.max(1, narration.total)})` }} /></span>
            </button>
            <button type="button" aria-label={`Speed, now ${rate} times`} onClick={() => update({ rate: RATES[(RATES.indexOf(rate) + 1) % RATES.length] })}>{rate}×</button>
            <button type="button" aria-label="Stop listening" onClick={narration.stop}><Icon name="close" /></button>
          </div>
        )}

        <div className="rd-tools">
          <button type="button" className="rd-where" aria-expanded={panel === "contents"} aria-controls={panel === "contents" ? "rd-panel" : undefined}
            aria-label={`Contents. ${items[section]?.text ?? ""} ${reading}`} disabled={items.length < 2} onClick={(event) => toggle("contents", event.currentTarget)}>
            <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
              <circle cx="13" cy="13" r="11" pathLength="1" />
              <circle ref={ring} cx="13" cy="13" r="11" pathLength="1" />
              {left ? <path d="M9 10.5h8M9 13h8M9 15.5h5" /> : <path d="M8.5 13.5l3 3 6-6.5" />}
            </svg>
            <span><b>{items[section]?.text ?? "Contents"}</b><small>{reading}</small></span>
          </button>
          {narration.supported && status === "off" && (
            <button type="button" aria-label="Listen to the article" title="Listen" onClick={narration.toggle}><Icon name="listen" /></button>
          )}
          <button type="button" className="rd-aa" aria-label="Reading settings" title="Reading settings" aria-expanded={panel === "settings"}
            aria-controls={panel === "settings" ? "rd-panel" : undefined} onClick={(event) => toggle("settings", event.currentTarget)}><span aria-hidden="true">Aa</span></button>
          {(list.length > 0 || panel === "highlights") && (
            <button type="button" aria-label={`Your highlights, ${list.length}`} title="Your highlights" aria-expanded={panel === "highlights"}
              aria-controls={panel === "highlights" ? "rd-panel" : undefined} onClick={(event) => toggle("highlights", event.currentTarget)}><Icon name="pen" /><sup aria-hidden="true">{list.length}</sup></button>
          )}
        </div>
      </section>

      <Passages highlights={highlights} title={title} url={url} slug={slug} />
    </Shared.Provider>
  );
}
