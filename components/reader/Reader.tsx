"use client";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { Motif } from "@/lib/engraving";
import type { TocItem } from "@/lib/toc";
import { clip, passagesMarkdown } from "@/lib/reader/passages";
import { RATES, WIDTHS, type Prefs } from "@/lib/reader/prefs";
import { blockAt, readShare, worthResuming } from "@/lib/reader/progress";
import { tell } from "@/lib/companion/signals";
import ToolGuide from "@/components/ToolGuide";
import type { ArticleRecording } from "@/lib/queries/recording";
import { READER_KEYS } from "@/lib/reader-data";
import { WALK } from "@/components/CompanionBubble";
import { getReaderStats } from "@/lib/reader-stats";
import { articleText, blocksOf, bring, copyText, marksOf } from "./dom";
import { keepCompany } from "./company";
import { Icon } from "./icons";
import Passages from "./Passages";
import Settings from "./Settings";
import { useHighlights } from "./useHighlights";
import Terms from "./Terms";
import Trail, { type Walker } from "./Trail";
import { useNarration, type Narration } from "./useNarration";
import { usePrefs } from "./usePrefs";
import type { Upcoming } from "./Walk";

const Walk = dynamic(() => import("./Walk"), { ssr: false });

type Panel = "contents" | "settings" | "highlights";
/** The tools are beside the text on a wide screen, and in a bar at the foot of a narrow one. */
type Place = "rail" | "bar";

const Shared = createContext<{
  items: TocItem[];
  section: number;
  narration: Narration;
  minutes: number;
  parts: number;
  left: number;
  highlighted: number;
  open: { panel: Panel; place: Place } | null;
  panel: ReactNode;
  toggle: (panel: Panel, place: Place, from: HTMLElement) => void;
  walk: (top: boolean) => void;
  go: (id: string) => void;
  thread: (element: HTMLElement | null) => void;
} | null>(null);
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
  return (
    <nav ref={rail} className="rd-rail" aria-label="Reading">
      <Tools place="rail" />
      {items.length > 1 && (
        <>
          <p>In this article</p>
          <div className="rd-thread">
            <i ref={thread} aria-hidden="true" />
            <Contents />
          </div>
        </>
      )}
    </nav>
  );
}

function Tools({ place }: { place: Place }) {
  const { items, section, narration, left, highlighted, open, panel, toggle, walk } = useShared();
  const mine = open?.place === place ? open.panel : null;
  const reading = left ? `${left} min left` : "Finished";
  const opens = (which: Panel) => ({
    "aria-expanded": mine === which,
    "aria-controls": mine === which ? "rd-panel" : undefined,
    onClick: (event: MouseEvent<HTMLElement>) => toggle(which, place, event.currentTarget),
  });
  const ring = (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <circle cx="13" cy="13" r="11" pathLength="1" />
      <circle className="rd-ring" cx="13" cy="13" r="11" pathLength="1" />
      {left ? place === "bar" && <path d="M9 10.5h8M9 13h8M9 15.5h5" /> : <path d="M8.5 13.5l3 3 6-6.5" />}
    </svg>
  );
  return (
    <div className="rd-tools" data-place={place}>
      {place === "rail" ? <span className="rd-where">{ring}<b>{reading}</b></span> : (
        <button type="button" className="rd-where" disabled={items.length < 2} {...opens("contents")} aria-label={`Contents. ${items[section]?.text ?? ""} ${reading}`}>
          {ring}<span><b>{items[section]?.text ?? "Contents"}</b><small>{reading}</small></span>
        </button>
      )}
      {narration.supported && narration.status === "off" && place === "bar" && (
        <button type="button" aria-label="Listen to the article" title="Listen" onClick={() => narration.start()}><Icon name="listen" /></button>
      )}
      <button type="button" aria-label="Walk through it, one part at a time" title="Walk through" onClick={() => walk(false)}><Icon name="walk" /></button>
      <button type="button" className="rd-aa" aria-label="Reading settings" title="Reading settings" {...opens("settings")}><span aria-hidden="true">Aa</span></button>
      {(highlighted > 0 || mine === "highlights") && (
        <button type="button" aria-label={`Your highlights, ${highlighted}`} title="Your highlights" {...opens("highlights")}><Icon name="pen" /><sup aria-hidden="true">{highlighted}</sup></button>
      )}
      {mine && panel}
    </div>
  );
}

/** The two other ways through an article, under its title. */
export function StartButtons() {
  const { narration, minutes, parts, walk } = useShared();
  const { status, supported, toggle } = narration;
  return (
    <div className="rd-start">
      {supported && (
        <button type="button" className="rd-primary" onClick={toggle}>
          <Icon name={status === "playing" ? "pause" : "play"} size={18} />
          {status === "playing" ? "Pause" : status === "paused" ? "Go on listening" : `Listen, ${narration.length ? Math.max(1, Math.round(narration.length / 60)) : minutes} min`}
        </button>
      )}
      <button type="button" onClick={() => walk(true)}><Icon name="walk" size={18} />{parts > 1 ? `Walk through, ${parts} parts` : "Walk through"}</button>
    </div>
  );
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/**
 * The reading experience around a server-rendered article: where the reader is, the
 * bar of tools, listening, highlights and settings. The text itself is `children` and
 * never renders again.
 */
export default function Reader({ articleId, slug, title, url, minutes, items, figures, points, next, ends, recording, children }: {
  articleId: string;
  slug: string;
  title: string;
  url: string;
  minutes: number;
  items: TocItem[];
  /** One for the start and one for each section. */
  figures: Motif[];
  /** The key takeaways, one sentence each. */
  points: string[];
  next: Upcoming | null;
  /** It is the last part of a series. */
  ends?: boolean;
  /** The article read aloud ahead of time, if it has been. */
  recording: ArticleRecording | null;
  children: ReactNode;
}) {
  const [prefs, save] = usePrefs();
  const update = useCallback((patch: Prefs) => {
    const { fontSize, focus, rate } = patch;
    if (fontSize && fontSize !== prefs.fontSize) tell({ type: "sized", larger: parseFloat(fontSize) > parseFloat(prefs.fontSize ?? "19") });
    else if ("focus" in patch && !!focus !== !!prefs.focus) tell({ type: "focused", on: !!focus });
    else if (rate && rate !== (prefs.rate ?? 1)) tell({ type: "paced", faster: rate > (prefs.rate ?? 1) });
    else if (Object.values(patch).every((value) => value === undefined) && !("voice" in patch && Object.keys(patch).length === 1)) tell({ type: "tool", event: { tool: "settings", did: "reset" } });
    else if ("theme" in patch) tell({ type: "tool", event: { tool: "settings", did: (["light", "dark", "sepia"] as const).find((name) => name === patch.theme) ?? "reset" } });
    else {
      const did = patch.width ? patch.width > (prefs.width ?? WIDTHS[1][1]) ? "wider" : "narrower"
        : (["font", "spacing", "figures", "voice"] as const).find((name) => (name === "font" ? "fontFamily" : name) in patch);
      if (did) tell({ type: "tool", event: { tool: "settings", did } });
    }
    save(patch);
  }, [prefs, save]);
  const narration = useNarration(prefs, title, recording);
  const highlights = useHighlights(articleId);
  const [open, setOpen] = useState<{ panel: Panel; place: Place } | null>(null);
  const [walking, setWalking] = useState<"top" | "here" | null>(null);
  const [section, setSection] = useState(-1);
  const [left, setLeft] = useState(minutes);
  const [away, setAway] = useState(false);
  const [inText, setInText] = useState(false);
  const [begun, setBegun] = useState(false);
  const [resume, setResume] = useState<{ block: HTMLElement; label: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const walker = useRef<Walker>(null);
  const knot = useRef<HTMLElement | null>(null);
  const thread = useCallback((element: HTMLElement | null) => { knot.current = element; }, []);
  const opener = useRef<HTMLElement | null>(null);
  // The section picked in the contents. It stays the current one until the reader moves on,
  // because the heading stops above the reading line, where a short section is already over.
  const picked = useRef<{ id: string; at?: number } | null>(null);

  // One listener and one layout read per frame for everything that follows the scroll.
  useEffect(() => {
    const content = articleText();
    if (!content) return;
    let blocks: HTMLElement[] = [], tops: number[] = [], heads: number[] = [], stops: number[] = [];
    let height = 0, frame = 0, now = -1, before = scrollY;
    const rings = document.querySelectorAll<SVGCircleElement>(".rd-ring");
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
      walker.current?.move(share);
      rings.forEach((ring) => { ring.style.strokeDashoffset = String(1 - share); });
      setInText(share > 0 && share < 1);
      setBegun(share > 0);
      setLeft(share >= 1 ? 0 : Math.max(1, Math.ceil(minutes * (1 - share))));

      if (picked.current?.at !== undefined && Math.abs(scrollY - picked.current.at) > 8) picked.current = null;
      const pick = picked.current ? items.findIndex(({ id }) => id === picked.current!.id) : -1;
      const at = pick >= 0 ? pick : share >= 1 && heads.length ? heads.length - 1 : blockAt(heads, innerHeight * 0.4 - top);
      setSection(at);
      if (knot.current && stops.length) {
        const from = heads[at] ?? 0, to = heads[at + 1] ?? height;
        const within = Math.min(1, Math.max(0, (innerHeight * 0.4 - top - from) / Math.max(1, to - from)));
        const reach = share >= 1 ? stops[stops.length - 1] : at < 0 ? 0 : stops[at] + (stops[at + 1] - stops[at]) * within;
        knot.current.style.setProperty("--reach", `${reach}px`);
      }

      // The paragraph on the reading line, for readers who dim the others. A heading brings the text below it.
      const block = pick >= 0 ? blockAt(tops, heads[pick] + 1) : blockAt(tops, innerHeight * 0.42 - top);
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
    const arrive = () => {
      const top = picked.current && document.getElementById(picked.current.id)?.getBoundingClientRect().top;
      // An earlier movement can end after the click. This one ends at the heading, or at the end of the page.
      if (typeof top === "number" && (Math.abs(top) < 120 || scrollY + innerHeight > document.documentElement.scrollHeight - 4)) picked.current!.at ??= scrollY;
    };
    const moveOn = () => { picked.current = null; };
    measure();
    const sizer = new ResizeObserver(measure);
    sizer.observe(content);
    addEventListener("scroll", scroll, { passive: true });
    addEventListener("resize", scroll);
    addEventListener("scrollend", arrive);
    addEventListener("wheel", moveOn, { passive: true });
    addEventListener("touchmove", moveOn, { passive: true });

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
      removeEventListener("scrollend", arrive);
      removeEventListener("wheel", moveOn);
      removeEventListener("touchmove", moveOn);
    };
  }, [articleId, items, minutes]);

  const go = useCallback((id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    picked.current = { id };
    bring(target);
    // There may be nothing to scroll.
    dispatchEvent(new Event("scroll"));
    // Older Safari doesn't tell when a scroll has ended.
    if (!("onscrollend" in window)) setTimeout(() => dispatchEvent(new Event("scrollend")), 1200);
    history.replaceState(null, "", `#${id}`);
    // The keyboard and screen readers go along.
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }, []);

  // Everything that floats over the page goes while its text is being read.
  useEffect(() => {
    document.body.toggleAttribute("data-reading", inText);
    return () => document.body.removeAttribute("data-reading");
  }, [inText]);

  const toggle = useCallback((panel: Panel, place: Place, from: HTMLElement) => {
    opener.current = from;
    setOpen((now) => now?.panel === panel && now.place === place ? null : { panel, place });
  }, []);
  const shut = useCallback(() => {
    setOpen(null);
    opener.current?.focus();
  }, []);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!(event.target as Element).closest?.(".rd-tools")) setOpen(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") shut();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open, shut]);
  // Beside its button, and all of it on the screen.
  useLayoutEffect(() => {
    const box = open?.place === "rail" ? document.getElementById("rd-panel") : null;
    if (!box) return;
    const beside = box.parentElement!.getBoundingClientRect().top;
    box.style.top = `${Math.max(16, Math.min(beside, innerHeight - box.offsetHeight - 16))}px`;
  }, [open]);
  const walk = useCallback((top: boolean) => {
    setOpen(null);
    setResume(null);
    setWalking(top ? "top" : "here");
  }, []);
  const leave = useCallback(() => setWalking(null), []);

  // Amr follows along: how much of the text went by, and whether there was time to read it.
  const parts = figures.length, nextSlug = next?.slug, nextTitle = next?.title;
  useEffect(() => {
    let spent = 0, before = 0, half = false, done = false;
    const company = keepCompany(slug);
    const timer = window.setInterval(() => {
      const content = articleText();
      if (document.hidden || !content) return;
      const { top, height } = content.getBoundingClientRect();
      const share = readShare(top, height, innerHeight);
      if (share > 0 && share < 1) spent++;
      company.look(share);
      // A walk through counts as reading, and so does a page that was opened at its end.
      const pace = spent / (minutes * 60);
      if (!half && before > 0 && share >= 0.5 && share < 1) {
        half = true;
        tell({ type: "halfway", slug, pace, parts });
      }
      if (!done && before > 0 && share >= 1) {
        done = true;
        // ReadingTracker may not have written this one down yet.
        let mine = false;
        try { mine = !!JSON.parse(localStorage.getItem(READER_KEYS.history) || "{}")[articleId]?.completed; } catch {}
        const { completed, streak } = getReaderStats();
        tell({ type: "finished", slug, pace, parts, completed: completed + (mine ? 0 : 1), streak,
          next: nextSlug && nextTitle ? { slug: nextSlug, title: nextTitle } : undefined, ends });
      }
      before = share;
    }, 1000);
    return () => {
      window.clearInterval(timer);
      company.leave();
    };
  }, [articleId, slug, minutes, parts, nextSlug, nextTitle, ends]);
  useEffect(() => {
    const open = () => walk(false);
    window.addEventListener(WALK, open);
    return () => window.removeEventListener(WALK, open);
  }, [walk]);

  const { status } = narration;
  const heard = useRef(status);
  useEffect(() => {
    if ((status === "playing") !== (heard.current === "playing")) tell({ type: "listening", on: status === "playing" });
    heard.current = status;
  }, [status]);
  // Leaving the page ends the reading too.
  useEffect(() => () => { if (heard.current === "playing") tell({ type: "listening", on: false }); }, []);
  const { list, remove } = highlights;
  const panel = open && (
    <div className="rd-panel" id="rd-panel" role="region" aria-labelledby="rd-panel-title">
      <div className="rd-panel-head">
        {open.panel === "settings" && <ToolGuide leaves />}
        <h2 id="rd-panel-title">{{ contents: "In this article", settings: "Reading settings", highlights: "Your highlights" }[open.panel]}</h2>
        <button type="button" aria-label="Close" onClick={shut}><Icon name="close" /></button>
      </div>
      {open.panel === "contents" && <Contents onGo={() => setOpen(null)} />}
      {open.panel === "settings" && <Settings prefs={prefs} update={update} narration={narration} />}
      {open.panel === "highlights" && (
        <>
          <ol className="rd-list">
            {list.map((item) => (
              <li key={item.id} data-color={item.color}>
                <button type="button" onClick={() => {
                  const content = articleText();
                  const target = content && marksOf(content, item.id)[0];
                  if (target) bring(target, "center");
                  setOpen(null);
                }}>{clip(item.text, 160)}{item.note && <small>{item.note}</small>}</button>
                <button type="button" aria-label="Remove highlight" onClick={() => remove(item.id)}><Icon name="bin" size={18} /></button>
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
  );
  const shared = {
    items, section, narration, minutes, parts: figures.length, left, highlighted: list.length, open, panel, toggle, walk, go, thread,
  };
  const rate = prefs.rate ?? 1;
  // Before the text begins, the buttons under the title do the same.
  const hide = (away || !begun) && !open && !resume;

  return (
    <Shared.Provider value={shared}>
      <div className="rd-progress" aria-hidden="true"><i ref={bar} /></div>
      {children}

      <section className="rd-dock" aria-label="Reading tools" data-away={hide || undefined}>
        {resume && !open && status === "off" && (
          <div className="rd-resume">
            <button type="button" onClick={() => { bring(resume.block, "center"); setResume(null); }}>
              <small>Continue where you left off</small>{resume.label}
            </button>
            <button type="button" aria-label="Start from the top" onClick={() => setResume(null)}><Icon name="close" size={18} /></button>
          </div>
        )}

        {narration.failed && (
          <div className="rd-failed">
            <p role="alert">This browser could not read the article aloud. {narration.voices.length > 1 ? "Try another voice in the reading settings, or another browser." : "Another browser may be able to."}</p>
            <button type="button" aria-label="Close" onClick={narration.dismiss}><Icon name="close" size={18} /></button>
          </div>
        )}
        {status !== "off" && (
          <div className="rd-player" role="group" aria-label="Listening">
            <i className="rd-heard" aria-hidden="true" style={{ transform: `scaleX(${narration.index / Math.max(1, narration.total)})` }} />
            <button type="button" className="rd-now" aria-label="Open the walk through" title="Open the walk through" onClick={() => walk(false)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/profile.jpg" alt="" width={40} height={40} />
              <span><b>{items[section]?.text ?? title}</b><small>{clock(narration.secondsLeft)} left{narration.recorded && ", computer voice"}</small></span>
            </button>
            <button type="button" className="rd-speed" aria-label={`Speed, now ${rate} times`} onClick={() => update({ rate: RATES[(RATES.indexOf(rate) + 1) % RATES.length] })}>{rate}×</button>
            <button type="button" aria-label="Previous sentence" onClick={() => narration.jump(-1)}><Icon name="back" /></button>
            <button type="button" className="rd-primary" aria-label={status === "playing" ? "Pause" : "Go on"} onClick={narration.toggle}>
              <Icon name={status === "playing" ? "pause" : "play"} />
            </button>
            <button type="button" className="rd-forward" aria-label="Next sentence" onClick={() => narration.jump(1)}><Icon name="next" /></button>
            <button type="button" aria-label="Stop listening" onClick={narration.stop}><Icon name="close" /></button>
          </div>
        )}
        <Tools place="bar" />
      </section>
      <Trail ref={walker} inText={inText} section={section} items={items} parts={figures.length} points={points.length > 0} listening={status === "playing"} onWalk={() => walk(false)} />

      {walking && <Walk title={title} points={points} slug={slug} items={items} figures={figures} minutes={minutes} narration={narration} next={next} top={walking === "top"} onClose={leave} />}
      <Terms />
      <Passages highlights={highlights} title={title} url={url} slug={slug} />
    </Shared.Provider>
  );
}
