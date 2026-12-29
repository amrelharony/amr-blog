"use client";
import { createElement, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import Link from "next/link";
import Script from "next/script";
import { PICK, SEARCH, WALK } from "./CompanionBubble";
import { openingOf, startChat, type ChatErrands } from "./errands/chat";
import type { AmrController, Reaction } from "./Mascot";
import { animateReply, createTalker, type Talker } from "@/lib/companion/talker";
import { answerTo, articleChoices, mentions, NEEDS_GLOSSARY, siteChoices, spokenOf, type Answer, type Choice, type Found, type Page, type Topic } from "@/lib/companion/topics";
import type { SearchResponse } from "@/lib/search";

interface Turn {
  id: number;
  topic: Topic;
  asked: string;
  /** Missing while the glossary is on its way. */
  answer?: Answer;
  /** The glossary did not come. */
  failed?: boolean;
  /** Articles that were found for it. */
  found?: Found[];
}

/** Room for him to stand beside the conversation, at the same width and height as in app/amr.css. */
const WIDE = "(min-width: 760px) and (min-height: 560px)";
const watchWide = (changed: () => void) => {
  const media = window.matchMedia(WIDE);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
};
const isWide = () => window.matchMedia(WIDE).matches;

const slugOf = (path: string) => decodeURIComponent(path.replace(/^\/p\//, ""));
const textOf = (selector: string) => document.querySelector(selector)?.textContent?.trim() ?? "";

/** What the article on the page says about itself (app/p/[slug]/page.tsx). */
function readPage(): Page {
  const all = <T extends HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];
  return {
    excerpt: textOf(".lb-article-excerpt"),
    points: all(".lb-tldr-body li").flatMap((item) => item.textContent?.trim() || []),
    terms: [...new Set(all(".lb-content .rd-term").flatMap((element) => element.dataset.term || []))],
    next: all<HTMLAnchorElement>("a.lb-read-next-card, a.lb-related-card").flatMap((card) => {
      const title = card.querySelector(".lb-read-next-title, .lb-related-card-title")?.textContent?.trim();
      return title ? [{ slug: slugOf(card.pathname), title }] : [];
    }).slice(0, 4),
  };
}

/** Articles for some words, by the search of the site. Without them the answer stands as it is. */
async function findArticles(words: string, signal: AbortSignal): Promise<Found[]> {
  try {
    const glossary = await import("@/lib/reader/terms");
    const response = await fetch(`/api/search?q=${encodeURIComponent(words)}`, { signal });
    if (!response.ok) return [];
    const { articles } = (await response.json()) as SearchResponse;
    const here = slugOf(location.pathname);
    return articles.filter((article) => article.slug !== here && mentions(article, words, glossary)).slice(0, 3).map(({ slug, title }) => ({ slug, title }));
  } catch {
    return [];
  }
}

const paths = {
  close: "M6 6l12 12M6 18 18 6",
  more: "M5 12h.1M12 12h.1M19 12h.1",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  out: "M7 17 17 7M8 7h9v9",
  book: "M12 6q-5-3-10-1v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  cards: "M8 6l9-2.5a1.5 1.5 0 0 1 1.9 1L22 16a1.5 1.5 0 0 1-1 1.9L15 19.6M4 7h8a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 12 21H4a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 4 7zM8 11l2 3-2 3-2-3z",
  idea: "M9 18v-2a7 7 0 1 1 6 0v2H9m1 3h4",
  steps: "M10 6h11M10 12h11M10 18h11M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2",
  list: "M9 6h12M9 12h12M9 18h12M4 6h.1M4 12h.1M4 18h.1",
  search: "M4 11a7 7 0 1 0 14 0 7 7 0 1 0-14 0m12 5 5 5",
  sound: "M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3",
  mail: "M3 5h18v14H3zm0 2 9 6 9-6",
  phone: "M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm4 17h2",
  user: "M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0zm-3 13a7 7 0 0 1 14 0",
  retry: "M4 4v6h6M4 10a8 8 0 1 1 .6 6",
};
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={name === "more" ? 3.4 : 1.8}>
      <path d={paths[name]} />
    </svg>
  );
}

function Articles({ title, list, onOpen }: { title: string; list: Found[]; onOpen(): void }) {
  return (
    <section className="amr-sources">
      <h4>{title}</h4>
      {list.map(({ slug, title }) => (
        <Link key={slug} href={`/p/${encodeURIComponent(slug)}`} prefetch={false} onClick={onOpen}>{title}<Icon name="arrow" /></Link>
      ))}
    </section>
  );
}

interface Props {
  /** What he is asked as the window opens. */
  topic: Topic | null;
  close(): void;
  pathname: string;
  actor: RefObject<AmrController | null>;
  ready: boolean;
  hidden: boolean;
  toggleHidden(): void;
  /** He moves, but says nothing on the page. */
  silent: boolean;
  toggleSilent(): void;
}

/** The window of Amr. It is there while it is open, and begins anew each time. */
export default function MascotChat({ topic, close, pathname, actor, ready, hidden, toggleHidden, silent, toggleSilent }: Props) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [chatSession, setChatSession] = useState(0);
  const [settings, setSettings] = useState(false);
  const [tilt, setTilt] = useState(false);
  const [tiltAvailable, setTiltAvailable] = useState(false);
  const [offerTilt, setOfferTilt] = useState(false);
  const [requestingTilt, setRequestingTilt] = useState(false);
  const [motionNote, setMotionNote] = useState("");
  const [status, setStatus] = useState("");
  const [page] = useState(readPage);
  const panel = useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const latest = useRef<HTMLDivElement>(null);
  /** The press began beside the sheet. One that began in it may be selecting text. */
  const beside = useRef(false);
  const mascot = useRef<HTMLDivElement>(null);
  const inline = useRef<AmrController | null>(null);
  /** What he does at the window itself. */
  const errands = useRef<ChatErrands | null>(null);
  const speaks = useRef(false);
  const online = useRef<HTMLElement>(null);
  const onlineActing = useRef(false);
  const count = useRef(0);
  const looking = useRef<AbortController | null>(null);
  // Another size of him, so another figure.
  const wide = useSyncExternalStore(watchWide, isWide, () => false);
  /** What he does as it opens, unless he was asked something. Only at the size at which it opened. */
  const [opening] = useState(() => topic ? null : openingOf(actor, wide));
  const opens = useRef(opening);
  const reading = pathname.startsWith("/p/");
  const pick = ready && !hidden;
  const welcome = !turns.length;

  useLayoutEffect(() => {
    const dialog = panel.current!;
    dialog.showModal();
    const visual = window.visualViewport;
    const fit = () => {
      dialog.style.setProperty("--amr-top", (visual?.offsetTop ?? 0) + "px");
      dialog.style.setProperty("--amr-height", (visual?.height ?? window.innerHeight) + "px");
    };
    fit();
    visual?.addEventListener("resize", fit);
    visual?.addEventListener("scroll", fit);
    window.addEventListener("resize", fit);
    dialog.focus({ preventScroll: true });
    return () => {
      visual?.removeEventListener("resize", fit);
      visual?.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
      dialog.close();
    };
  }, []);

  useLayoutEffect(() => {
    if (!ready || !mascot.current || !window.AmrSprite) return;
    const sprite = window.AmrSprite.mount(mascot.current, { assets: "/amr/", site: "blog", inline: true, side: "left" });
    inline.current = sprite;
    const works = errands.current = startChat({ dialog: panel.current!, amr: () => inline.current, wide, busy: () => speaks.current || onlineActing.current });
    if (opens.current?.wide === wide) {
      works.open(opens.current.name);
      // Only once, and not again when the window of the browser changes. In development all of this runs twice at first.
      window.setTimeout(() => { opens.current = null; });
    }
    return () => {
      works.stop();
      errands.current = null;
      sprite.destroy();
      inline.current = null;
    };
  }, [actor, ready, wide]);

  useEffect(() => {
    // The glossary is wanted soon, and the page doesn't need it before that.
    void import("@/lib/reader/terms").catch(() => {});
    // Conversations with the AI that answered here until December 2026 were kept in the browser.
    try {
      for (const key of Object.keys(localStorage)) if (key.startsWith("amr_chat_history")) localStorage.removeItem(key);
    } catch {}
  }, []);

  useEffect(() => {
    if (!ready || hidden) { setOfferTilt(false); return; }
    function refresh() {
      const state = actor.current?.motionStatus();
      setTilt(!!state?.enabled);
      setTiltAvailable(!!state?.available);
      if (!state?.available || state.enabled) setOfferTilt(false);
    }
    refresh();
    if (actor.current?.motionStatus().offer && !topic) {
      setOfferTilt(true);
      actor.current.markOffered();
    }
    window.addEventListener("amr:tilt", refresh);
    return () => window.removeEventListener("amr:tilt", refresh);
  }, [actor, ready, hidden, topic]);

  // He says the answer that is on the screen, with his mouth on the words and in his hand what they are about.
  const [voice, setVoice] = useState<{ talker: Talker; ending: Reaction } | null>(null);
  useLayoutEffect(() => {
    const chat = online.current;
    if (!chat) return;
    const poses = new Map<string, Reaction>([
      ["listening", "listen"], ["speaking", "talk"],
      ["welcome", "wave"], ["thinking", "think"], ["explain", "explain"],
      ["point", "point"], ["encourage", "approve"], ["unsure", "unsure"],
    ]);
    const react = (event: Event) => {
      if (!(event instanceof CustomEvent)) return;
      if (event.detail === "rest") {
        if (onlineActing.current) inline.current?.react("rest");
        onlineActing.current = false;
        return;
      }
      const pose = poses.get(event.detail);
      if (!pose || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      setVoice(null);
      errands.current?.drop();
      onlineActing.current = true;
      inline.current?.react(pose);
    };
    chat.addEventListener("ask-amr-gesture", react);
    return () => {
      chat.removeEventListener("ask-amr-gesture", react);
      onlineActing.current = false;
    };
  }, [chatSession]);
  useEffect(() => {
    speaks.current = !!voice;
    if (!voice) return;
    return animateReply(voice.talker, () => inline.current, () => {
      inline.current?.react(voice.ending);
      setVoice(null);
    }, errands.current?.pressing());
  }, [voice]);

  // He looks at whoever he talks to, and now and then at the conversation beside him.
  const talking = !!voice;
  useEffect(() => {
    if (!ready) return;
    let timer = window.setTimeout(function glance() {
      if (!document.hidden) inline.current?.look?.(scroller.current);
      timer = window.setTimeout(glance, 5_000 + Math.random() * 4_000);
    }, talking ? 250 : 3_200);
    return () => window.clearTimeout(timer);
  }, [ready, wide, talking]);

  const ask = useCallback(async (topic: Topic, label = "") => {
    onlineActing.current = false;
    const id = ++count.current;
    looking.current?.abort();
    const { signal } = looking.current = new AbortController();
    setOfferTilt(false);
    setStatus("");
    setVoice(null);
    setTurns((all) => [...all.filter(({ answer }) => answer), { id, topic, asked: label }]);
    const put = (change: Partial<Turn>) => {
      if (!signal.aborted) setTurns((all) => all.map((turn) => turn.id === id ? { ...turn, ...change } : turn));
    };
    let answer: Answer;
    try {
      const glossary = NEEDS_GLOSSARY(topic) ? await import("@/lib/reader/terms") : null;
      answer = answerTo(topic, page, glossary, pick)
        ?? { asked: label, says: "I have nothing written about that yet.", then: reading ? articleChoices(page) : siteChoices(pick) };
    } catch {
      return put({ failed: true });
    }
    if (signal.aborted) return;
    put({ answer, asked: answer.asked });
    inline.current?.prepareReply?.(answer.asked);
    setVoice({ talker: createTalker(spokenOf(answer)), ending: window.AmrSprite?.replyPose?.(answer.asked) ?? "nod" });
    if (answer.about) put({ found: await findArticles(answer.about, signal) });
  }, [page, pick, reading]);

  // What the window was opened for.
  const first = useRef(topic);
  useEffect(() => {
    if (first.current) void ask(first.current);
    first.current = null;
  }, [ask]);

  // A new question goes to the top, with its answer below it.
  const answered = turns.findLast(({ answer, failed }) => answer || failed)?.id;
  useLayoutEffect(() => {
    const box = scroller.current, turn = latest.current;
    if (!box || !turn || !answered) return;
    // Room below a short answer, or it could not get there.
    turn.style.minHeight = `${box.clientHeight - 28}px`;
    turn.querySelector<HTMLElement>(".amr-assistant")?.focus({ preventScroll: true });
    box.scrollTo({
      top: box.scrollTop + turn.getBoundingClientRect().top - box.getBoundingClientRect().top - 14,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
    return () => { turn.style.minHeight = ""; };
  }, [answered]);

  // The questions are on the screen again, and he deals them or waves.
  useLayoutEffect(() => {
    if (chatSession && !errands.current?.again()) inline.current?.react("wave");
  }, [chatSession]);

  function choose(choice: Choice, button?: HTMLElement) {
    if ("topic" in choice) {
      opens.current = null;
      errands.current?.press(button);
      return void ask(choice.topic, choice.label);
    }
    if (choice.does === "start") {
      looking.current?.abort();
      setTurns([]);
      // Remounting also cancels any pending online reply and clears its consent.
      onlineActing.current = false;
      setChatSession((session) => session + 1);
      setVoice(null);
      setStatus("");
      scroller.current?.scrollTo(0, 0);
      panel.current?.focus({ preventScroll: true });
      return;
    }
    close();
    // Once the window is gone and he is back on the page.
    const { does } = choice;
    window.setTimeout(() => window.dispatchEvent(new Event(does === "pick" ? PICK : does === "walk" ? WALK : SEARCH)), does === "pick" ? 160 : 0);
  }

  async function toggleTilt() {
    if (requestingTilt) return;
    const fromOffer = !settings;
    setOfferTilt(false);
    setMotionNote("");
    if (tilt) {
      actor.current?.disableMotion();
      setTilt(false);
      return;
    }
    setRequestingTilt(true);
    const on = await actor.current?.enableMotion();
    setRequestingTilt(false);
    setTilt(!!on);
    if (!panel.current?.open) return;
    const note = on ? "Tilt is on. Close this window, then gently turn or tip your phone to see Amr react." : "Tilt is off. Check motion access, then try Options.";
    if (fromOffer) {
      setStatus(note);
      more.current?.focus({ preventScroll: true });
    } else setMotionNote(note);
    if (on) inline.current?.react("nod");
  }

  const choices = reading ? articleChoices(page) : siteChoices(pick);
  return (
    <dialog lang="en" dir="ltr" ref={panel} className={"amr-chat" + (welcome ? " amr-start" : "")} id="amr-chat" tabIndex={-1}
      aria-labelledby="amr-title" aria-modal="true"
      onCancel={(e) => {
        e.preventDefault();
        if (settings) {
          setSettings(false);
          more.current?.focus();
        } else close();
      }}
      onPointerDown={(e) => {
        beside.current = e.target === e.currentTarget;
        if (!menu.current?.contains(e.target as Node)) setSettings(false);
      }}
      onClick={(e) => { if (e.target === e.currentTarget && beside.current) close(); }}>
      <div className="amr-sheet">
        <div className="amr-panel" />
        <header className="amr-top">
          <div className="amr-tile" aria-hidden="true"><div ref={mascot} className="amr-host" /></div>
          <h2 id="amr-title">Ask Amr</h2>
          <div className="amr-actions" ref={menu} onBlur={(e) => {
            if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setSettings(false);
          }}>
            <button ref={more} aria-label="Options" aria-expanded={settings} aria-controls="amr-options"
              onClick={() => setSettings(!settings)}><Icon name="more" /></button>
            {settings && (
              <section className="amr-options" id="amr-options" aria-label="Options">
                {!hidden && (tiltAvailable || tilt) && <button onClick={toggleTilt} aria-pressed={tilt} disabled={!ready || requestingTilt}>
                  <Icon name="phone" />Phone tilt<span>{tilt ? "On" : "Off"}</span>
                </button>}
                {motionNote && <p role="status">{motionNote}</p>}
                <button onClick={toggleHidden} aria-pressed={!hidden}>
                  <Icon name="user" />Show Amr on page<span>{hidden ? "Off" : "On"}</span>
                </button>
                {!hidden && <button onClick={toggleSilent} aria-pressed={!silent}>
                  <Icon name="idea" />Tips from Amr<span>{silent ? "Off" : "On"}</span>
                </button>}
                {!hidden && <button onClick={() => {
                  const side = actor.current?.side?.() === "left" ? "right" : "left";
                  close();
                  // He walks once the window is out of the way.
                  window.setTimeout(() => actor.current?.moveTo?.(side), 120);
                }}>
                  <Icon name="arrow" />Move Amr to the other side
                </button>}
                {hidden ? <p>Open Ask Amr again from Quick actions in the top menu.</p> :
                  <p className="amr-gestures">Drag him to carry him around. Hold the Ask Amr label on the page to meet a little bird, or focus it and press Shift+Enter. Try holding his hand or shoes twice.</p>}
              </section>
            )}
          </div>
          <button aria-label="Close" onClick={close}><Icon name="close" /></button>
          {welcome && (
            <div className="amr-intro">
              <h3>{reading ? "Let’s unpack this article." : "Hi, I’m Amr."}</h3>
              <p>{reading ? "Pick a question about it, or let me walk you through." : "I can show you around Fintech Bilinguals. What are you looking for?"}</p>
            </div>
          )}
        </header>

        <div ref={scroller} className="amr-scroll">
          {welcome && offerTilt && (
            <section className="amr-offer" aria-labelledby="amr-tilt-question">
              <div><strong id="amr-tilt-question">Let Amr and the artwork react to tilts and turns?</strong>
                <small>Motion stays on this device.</small></div>
              <button className="amr-allow" onClick={toggleTilt}><Icon name="phone" />Allow tilt</button>
              <button onClick={() => {
                actor.current?.disableMotion();
                setOfferTilt(false);
                setStatus("You can turn tilt on in Options.");
                more.current?.focus({ preventScroll: true });
              }}>Not now</button>
            </section>
          )}
          <Script type="module" src="/_ask-amr/widget.js" referrerPolicy="no-referrer" />
          {createElement("ask-amr-chat", { key: chatSession, ref: online, "data-ai": "", "data-title": "Fintech Bilinguals" })}
          {welcome ? (
            <section className="amr-prompts" aria-label="Questions">
              {choices.map((choice) => (
                <button key={choice.label} onClick={(e) => choose(choice, e.currentTarget)}>
                  <Icon name={choice.icon ?? "arrow"} />{choice.label}<Icon name="arrow" />
                </button>
              ))}
            </section>
          ) : (
            <div role="log" aria-label="Conversation">
              {turns.map(({ id, topic, asked, answer, failed, found }, i) => (
                <div key={id} ref={i === turns.length - 1 ? latest : undefined} className="amr-turn">
                  {asked && <p className="amr-msg amr-user"><span className="lb-visually-hidden">You: </span>{asked}</p>}
                  <div className="amr-msg amr-assistant" tabIndex={-1}>
                    <span className="lb-visually-hidden">Amr: </span>
                    {failed ? (
                      <>
                        <p>I can’t get to my notes just now. Are you online?</p>
                        <div className="amr-follow"><button onClick={() => ask(topic, asked)}><Icon name="retry" />Try again</button></div>
                      </>
                    ) : !answer ? <p>One moment…</p> : (
                      <>
                        <p dir="auto">{answer.says}</p>
                        {answer.list && <ul dir="auto">{answer.list.map((item) => <li key={item}>{item}</li>)}</ul>}
                        {answer.facts && <dl>{answer.facts.map(({ name, text }) => <div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}</dl>}
                        {answer.read && <Articles title="Read next" list={answer.read} onOpen={close} />}
                        {!!found?.length && <Articles title="Articles that mention it" list={found} onOpen={close} />}
                        {answer.links && (
                          <p className="amr-links">
                            {answer.links.map(({ label, href }) => href.startsWith("/")
                              ? <Link key={href} href={href} prefetch={false} onClick={close}>{label}<Icon name="arrow" /></Link>
                              : <a key={href} href={href} target="_blank" rel="noopener">{label}<Icon name="out" /></a>)}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                  {i === turns.length - 1 && answer?.then && (
                    <section className="amr-follow" aria-label="More questions">
                      {answer.then.map((choice) => <button key={choice.label} data-does={"does" in choice ? choice.does : undefined} onClick={() => choose(choice)}>{choice.label}</button>)}
                    </section>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="amr-status" role="status">{status}</div>
      </div>
    </dialog>
  );
}
