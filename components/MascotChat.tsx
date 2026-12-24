"use client";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import Link from "next/link";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { PICK } from "./CompanionBubble";
import type { AmrController, Reaction } from "./Mascot";
import { ensureAnonSession } from "@/lib/supabase/anon";
import { getBrowserClient } from "@/lib/supabase/browser";
import { gestureFor, type Gesture } from "@/lib/companion/gestures";
import { createTalker, type Talker } from "@/lib/companion/talker";
import { thingFor, type Thing } from "@/lib/companion/things";

const CAT_FOLLOW_UPS: Record<string, string[]> = {
  identity: ["career journey", "certifications", "the book", "mentoring"],
  career: ["certifications", "education", "skills", "conferences"],
  cert: ["agile", "career", "education", "data"],
  book: ["conferences", "mentoring", "testimonials", "writing process"],
  conf: ["the book", "fintech", "career", "speaking"],
  skill: ["certifications", "career", "data", "agile"],
  mentor: ["testimonials", "contact", "impact", "career"],
  contact: ["mentoring", "linkedin", "career", "speaking"],
  testimonial: ["mentoring", "career", "the book", "leadership"],
  edu: ["certifications", "career", "digital transformation", "skills"],
  impact: ["career", "mentoring", "certifications", "conferences"],
  org: ["career", "fintech", "community", "banking"],
};
function followUps(cats: string[]): string[] {
  const out = new Set<string>();
  cats.forEach((c) => (CAT_FOLLOW_UPS[c] || []).forEach((f) => out.add(f)));
  return [...out].slice(0, 4);
}

interface Source { slug: string; title: string }
interface Msg {
  role: "user" | "assistant"; text: string; html?: string; sources?: Source[]; error?: boolean; stopped?: boolean;
  /** Said under a reply that ends too early. */
  note?: string;
  /** Asking again may bring the rest. */
  again?: boolean;
}
interface Limits { daily: number; dailyMax: number }

// Markdown rendered only after a reply completes; marked + sanitizer loaded on demand.
let _marked: ((s: string) => string) | null = null;
let _sanitize: ((s: string) => string) | null = null;
async function renderMarkdown(text: string): Promise<string> {
  try {
    if (!_marked) {
      const m = await import("marked");
      _marked = (s: string) => m.marked.parse(s, { async: false }) as string;
    }
    if (!_sanitize) {
      // Client-side only (browser DOM) — plain dompurify, not isomorphic-dompurify
      // (whose jsdom backend isn't needed here and breaks the serverless build).
      const d = await import("dompurify");
      _sanitize = (s: string) => d.default.sanitize(s, {
        ALLOWED_TAGS: ["p", "ul", "ol", "li", "strong", "em", "a", "code", "pre", "br", "blockquote", "h2", "h3", "h4", "hr"],
        ALLOWED_ATTR: ["href", "title", "start"],
      });
    }
    // Each paragraph or list runs in the direction of its own language, as it did while it arrived.
    const page = document.createElement("template");
    page.innerHTML = _sanitize(_marked(text));
    for (const block of page.content.children) block.setAttribute("dir", "auto");
    return page.innerHTML;
  } catch {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>");
  }
}

/** Room for him to stand beside the conversation, at the same width and height as in app/amr.css. */
const WIDE = "(min-width: 760px) and (min-height: 560px)";
const watchWide = (changed: () => void) => {
  const media = window.matchMedia(WIDE);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
};
const isWide = () => window.matchMedia(WIDE).matches;

function articlePageContext(): string {
  if (!location.pathname.startsWith("/p/")) return "";
  const h1 = document.querySelector("h1.lb-article-h1")?.textContent?.trim() || document.title;
  const ex =
    document.querySelector(".lb-article-excerpt")?.textContent?.trim() ||
    (document.querySelector('meta[name="description"]') as HTMLMetaElement | null)?.content ||
    "";
  const summary = document.querySelector(".lb-content")?.textContent?.trim() || "";
  return [h1, ex, summary].filter(Boolean).join(" — ").slice(0, 1200);
}

async function findSources(q: string, signal: AbortSignal): Promise<Source[]> {
  // The page of an article already names the ones closest to it.
  if (location.pathname.startsWith("/p/")) {
    return Array.from(document.querySelectorAll<HTMLAnchorElement>("a.lb-read-next-card, a.lb-related-card"), (card) => ({
      slug: decodeURIComponent(card.pathname.slice(3)),
      title: card.querySelector(".lb-read-next-title, .lb-related-card-title")?.textContent ?? "",
    })).filter((source) => source.title).slice(0, 3);
  }
  try {
    const sb = getBrowserClient();
    let { data } = await sb
      .from("longform_articles")
      .select("slug,title")
      .eq("published", true)
      .textSearch("search_vector", q, { type: "websearch" })
      .limit(3).abortSignal(signal);
    if (!data || !data.length) {
      const kw = q.split(/\s+/).filter((w) => w.length > 4).sort((a, b) => b.length - a.length)[0];
      if (kw) {
        // Escape LIKE metacharacters so a token like "100%off" isn't treated as a wildcard.
        const safe = kw.replace(/[%_\\]/g, (m) => "\\" + m);
        const r = await sb.from("longform_articles").select("slug,title").eq("published", true).ilike("title", `%${safe}%`).limit(3).abortSignal(signal);
        data = r.data;
      }
    }
    return (data || []) as Source[];
  } catch {
    return [];
  }
}

const HISTORY_KEY = "amr_chat_history";
type Turn = { role: "user" | "assistant"; content: string };
function readHistory(owner: string): Turn[] {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY + ":" + owner) || "[]");
    return Array.isArray(raw) ? raw.filter((turn) =>
      (turn?.role === "user" || turn?.role === "assistant") && typeof turn.content === "string"
    ).slice(-20) : [];
  } catch { return []; }
}
/** Adds to what is saved, which another tab may have added to since. */
function saveTurns(owner: string, turns: Turn[]) {
  try { localStorage.setItem(HISTORY_KEY + ":" + owner, JSON.stringify([...readHistory(owner), ...turns].slice(-20))); } catch {}
}

// Minimal Web Speech API shapes (not in the standard DOM lib) for voice input.
type SpeechRecognitionResultLike = { isFinal: boolean; 0: { transcript: string } };
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
}
type SpeechWindow = Window & {
  SpeechRecognition?: { new (): SpeechRecognitionLike };
  webkitSpeechRecognition?: { new (): SpeechRecognitionLike };
};

const paths = {
  close: "M6 6l12 12M6 18 18 6",
  more: "M5 12h.1M12 12h.1M19 12h.1",
  plus: "M12 4v16M4 12h16",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  send: "M12 20V4m-7 7 7-7 7 7",
  mic: "M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3",
  stop: "M5 5h14v14H5z",
  book: "M12 6q-5-3-10-1v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  cards: "M8 6l9-2.5a1.5 1.5 0 0 1 1.9 1L22 16a1.5 1.5 0 0 1-1 1.9L15 19.6M4 7h8a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 12 21H4a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 4 7zM8 11l2 3-2 3-2-3z",
  idea: "M9 18v-2a7 7 0 1 1 6 0v2H9m1 3h4",
  steps: "M10 6h11M10 12h11M10 18h11M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2",
  bank: "M2 9h20L12 3 2 9ZM5 12v6m5-6v6m4-6v6m5-6v6M3 21h18",
  chart: "M4 20V13m6 7V9m6 11V5M3 6l7-3m-3-1 3 1-1 3",
  phone: "M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm4 17h2",
  user: "M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0zm-3 13a7 7 0 0 1 14 0",
  copy: "M9 9h11v12H9zM5 15H3V3h11v2",
  retry: "M4 4v6h6M4 10a8 8 0 1 1 .6 6",
};
type IconName = keyof typeof paths;
function Icon({ name }: { name: IconName }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill={name === "stop" ? "currentColor" : "none"}
      stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={name === "more" ? 3.4 : 1.8}>
      <path d={paths[name]} />
    </svg>
  );
}

type Prompt = [IconName, string];
const community: Prompt[] = [
  ["bank", "How does open banking work?"],
  ["steps", "How do I start a career in fintech?"],
  ["book", "Which of Amr’s books should I read first?"],
];
const article: Prompt[] = [
  ["book", "What’s this article about?"],
  ["idea", "What’s the most useful takeaway?"],
  ["steps", "How could I use this with my team?"],
];

interface Props {
  open: boolean;
  /** A question put in the box when the chat opens. */
  draft: string;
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

export default function MascotChat({ open, draft, close, pathname, actor, ready, hidden, toggleHidden, silent, toggleSilent }: Props) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [limits, setLimits] = useState<Limits | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [settings, setSettings] = useState(false);
  const [tilt, setTilt] = useState(false);
  const [tiltAvailable, setTiltAvailable] = useState(false);
  const [offerTilt, setOfferTilt] = useState(false);
  const [requestingTilt, setRequestingTilt] = useState(false);
  const [motionNote, setMotionNote] = useState("");
  const [status, setStatus] = useState("");
  const panel = useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const inputEl = useRef<HTMLTextAreaElement>(null);
  /** The press began beside the sheet. One that began in it may be selecting text. */
  const beside = useRef(false);
  const mascot = useRef<HTMLDivElement>(null);
  const inline = useRef<AmrController | null>(null);
  const owner = useRef<string | null>(null);
  const history = useRef<Turn[]>([]);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const request = useRef<AbortController | null>(null);
  const related = useRef<AbortController | null>(null);
  // Another size of him, so another figure.
  const wide = useSyncExternalStore(watchWide, isWide, () => false);
  const welcome = !msgs.length;
  const reading = pathname.startsWith("/p/");
  const prompts = reading ? article : community;
  const typing = Boolean(input);
  const answering = streaming && Boolean(msgs.at(-1)?.text);
  // What the visitor is writing about. It has to last for a moment, because "open bank" is on the way to "open banking".
  const topic = typing ? thingFor(input) : null;
  const [about, setAbout] = useState(topic);
  useEffect(() => {
    const timer = window.setTimeout(() => setAbout(topic), !typing ? 0 : topic ? 350 : 900);
    return () => window.clearTimeout(timer);
  }, [topic, typing]);

  useEffect(() => {
    const sw = window as SpeechWindow;
    setVoiceSupported(!!(sw.SpeechRecognition || sw.webkitSpeechRecognition));
    return () => {
      request.current?.abort();
      related.current?.abort();
      const rec = recognition.current;
      recognition.current = null;
      try { rec?.stop(); } catch {}
    };
  }, []);

  useEffect(() => {
    if (!ready || !open || hidden) { setOfferTilt(false); return; }
    function refresh() {
      const state = actor.current?.motionStatus();
      setTilt(!!state?.enabled);
      setTiltAvailable(!!state?.available);
      if (!state?.available || state.enabled) setOfferTilt(false);
    }
    refresh();
    if (actor.current?.motionStatus().offer && !inputEl.current?.value && !request.current) {
      setOfferTilt(true);
      actor.current.markOffered();
    }
    window.addEventListener("amr:tilt", refresh);
    return () => window.removeEventListener("amr:tilt", refresh);
  }, [actor, ready, open, hidden]);

  useEffect(() => {
    if (open && draft) setInput(draft.slice(0, 500));
  }, [open, draft]);

  // Only restore exchanges that belong to the current Supabase session, and
  // always display what we send as history. Never inject stored markup.
  useEffect(() => {
    if (!open) return;
    const { data } = getBrowserClient().auth.onAuthStateChange((_: AuthChangeEvent, session: Session | null) => {
      const id = session?.user.id ?? null;
      if (owner.current === id) return;
      const previous = owner.current;
      owner.current = id;
      const saved = id ? readHistory(id) : [];
      const earlier: Msg[] = saved.map(({ role, content }) => ({ role, text: content }));
      if (previous) {
        request.current?.abort();
        related.current?.abort();
        request.current = null;
        setStreaming(false);
        setInput("");
        setLimits(null);
        setSuggestions([]);
      }
      pinned.current = true;
      if (!previous && request.current) {
        // A question was sent before we knew who asks. What was said before goes above it.
        history.current = [...saved, ...history.current].slice(-20);
        setMsgs((all) => [...earlier, ...all]);
      } else {
        history.current = saved;
        setMsgs(earlier);
      }
      // Kept as plain text, so it is formatted again like when it came.
      void Promise.all(earlier.map((msg) => msg.role === "assistant" ? renderMarkdown(msg.text) : undefined)).then((html) => {
        setMsgs((all) => all.map((msg, i) => html[i] && !msg.html && msg.role === "assistant" && msg.text === earlier[i].text ? { ...msg, html: html[i] } : msg));
      });
    });
    return () => data.subscription.unsubscribe();
  }, [open]);

  useLayoutEffect(() => {
    const dialog = panel.current;
    if (!open || !dialog) return;
    dialog.showModal();
    const visual = window.visualViewport;
    const fit = () => {
      dialog.style.setProperty("--amr-top", (visual?.offsetTop ?? 0) + "px");
      dialog.style.setProperty("--amr-height", (visual?.height ?? window.innerHeight) + "px");
      if (pinned.current && scroller.current && !dialog.classList.contains("amr-start")) scroller.current.scrollTop = scroller.current.scrollHeight;
    };
    fit();
    visual?.addEventListener("resize", fit);
    visual?.addEventListener("scroll", fit);
    window.addEventListener("resize", fit);
    if (matchMedia("(pointer:fine) and (min-width:601px)").matches) inputEl.current?.focus();
    else dialog.focus({ preventScroll: true });
    return () => {
      visual?.removeEventListener("resize", fit);
      visual?.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
      dialog.close();
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!ready || !open || !mascot.current || !window.AmrSprite) return;
    const sprite = window.AmrSprite.mount(mascot.current, { assets: "/amr/", site: "blog", inline: true, side: "left" });
    inline.current = sprite;
    return () => {
      sprite.destroy();
      inline.current = null;
    };
  }, [ready, open, wide]);

  useEffect(() => {
    if (!open) {
      stopVoice();
      setSettings(false);
      setStatus("");
      setMotionNote("");
      return;
    }
    // While he answers, his voice below decides.
    const mood: Reaction | null = listening ? "listen" : answering ? null : streaming ? "ponder" : typing ? about ? `with-${about}` : "listen" : null;
    if (mood) inline.current?.react(mood);
  }, [open, listening, streaming, answering, typing, about, ready, wide]);

  // He looks at whoever he talks to, and now and then at the conversation beside him.
  useEffect(() => {
    if (!open || !ready) return;
    let timer = window.setTimeout(function glance() {
      if (!document.hidden) inline.current?.look?.(scroller.current);
      timer = window.setTimeout(glance, 5_000 + Math.random() * 4_000);
    }, streaming ? 250 : 3_200);
    return () => window.clearTimeout(timer);
  }, [open, ready, wide, streaming]);

  // He says the answer while it arrives, with his mouth on the words and in his hand what they are about.
  const talker = useRef<Talker | null>(null);
  const [talking, setTalking] = useState(false);
  useEffect(() => {
    if (!talking || !open) return;
    let gesture: Gesture | undefined, thing: Thing | null = null, line = 0;
    // First his finger goes up: he has it. Then he begins.
    let pause = 3;
    inline.current?.react("idea");
    const timer = window.setInterval(() => {
      if (pause-- > 0) return;
      const voice = talker.current, amr = inline.current;
      const said = voice?.next();
      if (said?.sentence) {
        const next = thingFor(said.sentence, thing);
        // One object for a while, and then his hands again.
        if (next && line % 2 === 0) {
          thing = next;
          amr?.react(`with-${next}`);
        } else {
          gesture = gestureFor(said.sentence, line, gesture);
          amr?.react(`say-${gesture}`);
        }
        line++;
      }
      if (said) amr?.speak?.(said.word);
      else if (!voice || voice.done) {
        amr?.speak?.();
        setTalking(false);
        if (voice && !inputEl.current?.value && !recognition.current) amr?.react(voice === talker.current && ending.current || "nod");
      }
    }, 210);
    return () => window.clearInterval(timer);
  }, [talking, open]);
  /** How he ends the answer, by what was asked. */
  const ending = useRef<Reaction | null>(null);

  useLayoutEffect(() => {
    const el = inputEl.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = el.scrollHeight + "px";
  }, [open, input]);

  useLayoutEffect(() => {
    if (scroller.current && pinned.current) scroller.current.scrollTop = welcome ? 0 : scroller.current.scrollHeight;
  }, [msgs, open, streaming, suggestions, input, offerTilt, welcome]);

  function stopVoice() {
    const rec = recognition.current;
    recognition.current = null;
    setListening(false);
    try { rec?.stop(); } catch {}
  }

  // Dictation goes into the draft. A late result after closing, stopping or
  // sending cannot start a request, erase the draft or send an unintended turn.
  function toggleVoice() {
    if (recognition.current) return stopVoice();
    const sw = window as SpeechWindow;
    const SR = sw.SpeechRecognition || sw.webkitSpeechRecognition;
    if (!SR) return;
    const prefix = input.trimEnd();
    const failed = () => {
      stopVoice();
      setStatus("Voice input unavailable. Check microphone access or type a question.");
    };
    try {
      const rec = new SR();
      recognition.current = rec;
      rec.lang = "en-US";
      rec.continuous = false;
      rec.interimResults = true;
      rec.onresult = (e) => {
        if (recognition.current !== rec) return;
        const words = Array.from(e.results, (r) => r[0].transcript).join(" ");
        setInput([prefix, words].filter(Boolean).join(" ").slice(0, 500));
      };
      rec.onend = () => {
        if (recognition.current !== rec) return;
        recognition.current = null;
        setListening(false);
      };
      rec.onerror = () => { if (recognition.current === rec) failed(); };
      setStatus("");
      setListening(true);
      rec.start();
    } catch { failed(); }
  }

  function stopReply() {
    if (!request.current) return;
    request.current.abort();
    request.current = null;
    setStreaming(false);
    talker.current = null;
    setMsgs((all) => all.map((msg, i) => i === all.length - 1 ? { ...msg, stopped: true } : msg));
    inline.current?.react("rest");
  }

  function reset() {
    stopReply();
    related.current?.abort();
    stopVoice();
    setSettings(false);
    setInput("");
    setMsgs([]);
    setSuggestions([]);
    setStatus("");
    history.current = [];
    try {
      if (owner.current) localStorage.removeItem(HISTORY_KEY + ":" + owner.current);
      localStorage.removeItem(HISTORY_KEY);
    } catch {}
    pinned.current = true;
    inline.current?.react("wave");
    inputEl.current?.focus();
  }

  async function send(raw: string, retry = false) {
    const q = raw.trim().slice(0, 500);
    if (!q || request.current) return;
    setOfferTilt(false);
    stopVoice();
    setInput("");
    setStatus("");
    setSuggestions([]);
    pinned.current = true;
    const pageContext = articlePageContext();
    setMsgs((all) => [...(retry ? all.slice(0, -2) : all), { role: "user", text: q }, { role: "assistant", text: "" }]);
    setStreaming(true);
    inline.current?.prepareReply?.(q);
    talker.current = createTalker();
    ending.current = window.AmrSprite?.replyPose?.(q) ?? null;
    const ac = new AbortController();
    related.current?.abort();
    request.current = ac;
    const patch = (update: Partial<Msg>) => {
      if (ac.signal.aborted) return;
      setMsgs((all) => all.map((m, i) => i === all.length - 1 ? { ...m, ...update } : m));
      if (update.error) {
        talker.current = null;
        inline.current?.react("caution");
      }
    };
    let full = "";
    /** Keeps what has arrived of a reply that broke off. */
    const breakOff = async (note: string) => {
      const html = await renderMarkdown(full);
      if (ac.signal.aborted) return;
      patch({ text: full, html, note, again: true });
      talker.current?.hear(full, true);
    };
    try {
      const id = await ensureAnonSession();
      if (ac.signal.aborted) return;
      const res = await fetch("/api/chat", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: q, history: history.current.slice(-10), pageContext }),
        signal: ac.signal,
      });
      if (ac.signal.aborted) return;
      if (res.headers.has("x-ratelimit-daily")) {
        setLimits({
          daily: Number(res.headers.get("x-ratelimit-daily")),
          dailyMax: Number(res.headers.get("x-ratelimit-daily-max") || "25"),
        });
      }
      if (res.status === 429) return patch({ text: "Message limit reached. Please try again later.", error: true });
      if (!res.ok || !res.body) return patch({ text: "I couldn’t connect just now. Please try again in a moment.", error: true });
      const cats = (res.headers.get("x-kb-cats") || "").split(",").map((s) => s.trim());
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "", ending: "cut" | "long" | null = null;
      while (!ac.signal.aborted) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() || "";
        for (const line of lines) {
          if (!line.startsWith("data: ") || line.trim() === "data: [DONE]") continue;
          try {
            const part = JSON.parse(line.slice(6)), choice = part.choices?.[0];
            if (part.cut) ending = "cut";
            else if (choice?.finish_reason === "length") ending = "long";
            const token = choice?.delta?.content;
            if (typeof token === "string") {
              full += token;
              patch({ text: full });
              talker.current?.hear(full);
              setTalking(true);
            }
          } catch { /* malformed SSE chunk */ }
        }
      }
      if (ac.signal.aborted) return;
      if (!full.trim()) return patch({ text: "I couldn’t finish that reply. Please try again.", error: true });
      if (ending === "cut") return await breakOff("This reply was cut off.");
      const html = await renderMarkdown(full);
      if (ac.signal.aborted) return;
      patch({ text: full, html, note: ending === "long" ? "That is all that fits in one reply. Ask me to go on." : undefined });
      talker.current?.hear(full, true);
      const turns: Turn[] = [{ role: "user", content: q }, { role: "assistant", content: full }];
      history.current = [...history.current, ...turns].slice(-20);
      if (id && (!owner.current || owner.current === id)) saveTurns(id, turns);
      setSuggestions(followUps(cats));
      // Related reading is optional. Don't keep Stop active while links load,
      // and attach them only to the answer that requested them.
      related.current = ac;
      void findSources(q, ac.signal).then((sources) => {
        if (sources.length) patch({ sources });
      });
    } catch {
      if (full.trim()) await breakOff(navigator.onLine ? "I lost the connection before the end." : "You went offline before the end.");
      else patch({ text: navigator.onLine ? "I lost the connection. Try again?" : "You’re offline. Reconnect to send your question.", error: true });
    } finally {
      if (request.current === ac) {
        setStreaming(false);
        request.current = null;
      }
    }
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
    const note = on ? "Tilt is on. Close chat, then gently turn or tip your phone to see Amr react." : "Tilt is off. Check motion access, then try Chat options.";
    if (fromOffer) {
      setStatus(note);
      if (document.activeElement !== inputEl.current) more.current?.focus({ preventScroll: true });
    } else setMotionNote(note);
    if (on && !request.current && !inputEl.current?.value) inline.current?.react("nod");
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      if (!request.current) inline.current?.react("nod");
      setStatus("Reply copied");
    } catch { setStatus("Select the reply text to copy it."); }
  }

  if (!open) return null;
  const tiltOffer = offerTilt && (
    <section className="amr-offer" aria-labelledby="amr-tilt-question">
      <div><strong id="amr-tilt-question">Let Amr react to tilts and turns?</strong>
        <small>Motion stays on this device.</small></div>
      <button className="amr-allow" onClick={toggleTilt}><Icon name="phone" />Allow tilt</button>
      <button onClick={() => {
        actor.current?.disableMotion();
        setOfferTilt(false);
        setStatus("You can enable tilt in Chat options.");
        more.current?.focus({ preventScroll: true });
      }}>Not now</button>
    </section>
  );

  return (
    <dialog ref={panel} className={"amr-chat" + (welcome ? " amr-start" : "")} id="amr-chat"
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
          <h2 id="amr-title"><span aria-hidden="true" />Ask Amr</h2>
          <div className="amr-actions" ref={menu} onBlur={(e) => {
            if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setSettings(false);
          }}>
            <button ref={more} aria-label="Chat options" aria-expanded={settings} aria-controls="amr-options"
              onClick={() => setSettings(!settings)}><Icon name="more" /></button>
            {settings && (
              <section className="amr-options" id="amr-options" aria-label="Chat options">
                <button onClick={reset}><Icon name="plus" />New chat</button>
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
                  // He walks once the chat is out of the way.
                  window.setTimeout(() => actor.current?.moveTo?.(side), 120);
                }}>
                  <Icon name="arrow" />Move Amr to the other side
                </button>}
                {hidden ? <p>Open Ask Amr again from Quick actions in the top menu.</p> :
                  <p className="amr-gestures">Drag him to carry him around. Hold the Ask Amr label on the page to meet a little bird, or focus it and press Shift+Enter. Try holding his hand or shoes twice.</p>}
              </section>
            )}
          </div>
          <button aria-label="Close chat" onClick={close}><Icon name="close" /></button>
          {welcome && (
            <div className="amr-intro">
              <h3>{reading ? "Let’s unpack this article." : "Hi, I’m Amr."}</h3>
              <p>{reading ? "Ask me about the ideas here or how to put them to work." : "I’m your AI guide to Fintech Bilinguals. What would you like to explore?"}</p>
            </div>
          )}
        </header>

        <div ref={scroller} className="amr-scroll"
          onScroll={({ currentTarget: el }) => {
            pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
          }}>
          {welcome && tiltOffer}
          {welcome ? (
            <section className="amr-prompts" aria-label="Suggested questions">
              {prompts.map(([icon, text]) => (
                <button key={text} onClick={() => send(text)}>
                  <Icon name={icon} />{text}<Icon name="arrow" />
                </button>
              ))}
              {ready && !hidden && !reading && <button onClick={() => {
                close();
                // He is back on the page once the chat is gone.
                window.setTimeout(() => window.dispatchEvent(new Event(PICK)), 160);
              }}>
                <Icon name="cards" />Pick an article for me<Icon name="arrow" />
              </button>}
            </section>
          ) : (
            <div role="log" aria-label="Conversation" aria-busy={streaming}>
              {msgs.map((m, i) => (
                <div key={i} className={"amr-msg amr-" + m.role + (m.error ? " amr-error" : "")}>
                  <span className="lb-visually-hidden">{m.role === "assistant" ? "Amr" : "You"}</span>
                  {m.html
                    ? <div className="amr-md" dangerouslySetInnerHTML={{ __html: m.html }} />
                    : <span dir="auto">{m.text || (m.stopped ? "" : "Thinking…")}</span>}
                  {(m.stopped || m.note) && <p className="amr-note">{m.note ?? "Reply stopped"}</p>}
                  {!!m.sources?.length && (
                    <section className="amr-sources">
                      <h4>Related reading</h4>
                      {m.sources.map((s) => (
                        <Link key={s.slug} href={`/p/${encodeURIComponent(s.slug)}`} prefetch={false} onClick={close}>
                          {s.title}<Icon name="arrow" />
                        </Link>
                      ))}
                    </section>
                  )}
                  {m.role === "assistant" && i === msgs.length - 1 && !streaming && (
                    <div className="amr-reply-actions">
                      {m.error || m.stopped || m.again ?
                        <button onClick={() => send(msgs[i - 1]?.text || "", true)}><Icon name="retry" />Try again</button> :
                        <button onClick={() => copy(m.text)}><Icon name="copy" />Copy</button>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {!welcome && !streaming && (reading || suggestions.length > 0) && (
            <section className="amr-follow" aria-label="Explore more">
              {reading && <button onClick={() => send(article[0][1])}>Discuss this article</button>}
              {suggestions.map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}
            </section>
          )}
          {!welcome && tiltOffer}
        </div>

        <footer className="amr-footer">
          <div className="amr-status" role="status">{listening ? "Listening… Review your words before sending." : status}</div>
          <form className="amr-compose" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <textarea value={input} ref={inputEl} rows={1} maxLength={500} dir="auto" aria-label="Message"
              placeholder={listening ? "Listening…" : reading ? "Ask about this article…" : "Ask a question…"}
              onChange={(e) => {
                if (listening) stopVoice();
                setInput(e.target.value);
                setStatus("");
              }}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || !matchMedia("(pointer:fine)").matches) return;
                e.preventDefault();
                send(input);
              }} />
            {voiceSupported && !streaming && (
              <button type="button" className="amr-mic" aria-pressed={listening} onClick={toggleVoice}
                aria-label={listening ? "Stop voice input" : "Start voice input"}>
                <Icon name={listening ? "stop" : "mic"} />
              </button>
            )}
            {streaming
              ? <button key="stop" className="amr-send" aria-label="Stop reply" type="button" onClick={stopReply}><Icon name="stop" /></button>
              : <button key="send" className="amr-send" type="submit" aria-label="Send" disabled={!input.trim()}><Icon name="send" /></button>}
          </form>
          <div className="amr-note"><span>AI replies can contain mistakes.</span>
            {input.length >= 400 ? <span>{input.length}/500</span> : limits && <span>{limits.daily}/{limits.dailyMax} today</span>}
          </div>
        </footer>
      </div>
    </dialog>
  );
}
