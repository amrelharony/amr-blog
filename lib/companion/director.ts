import type { Reaction, Thrown } from "@/components/Mascot";
import type { Signal } from "./signals";
import { thingFor } from "./things";
import { answerTool } from "./tools";
import { named, type Topic } from "./topics";

// Decides how Amr answers what a visitor does: a movement, and now and then a few words.
// It holds no timers and touches no page, so every rule here can be tested.

export type Act =
  | { label: string; href: string }
  | { label: string; topic: Topic }
  | { label: string; walk: true }
  /** He draws an article from his cards. */
  | { label: string; pick: true };

export interface Reply {
  pose: Reaction;
  /** The visitor asked for something and this answers it. Otherwise he waits for a quiet moment. */
  direct: boolean;
  /** This flies from the pointer into his hands. */
  thrown?: Thrown;
  say?: string;
  act?: Act;
}

export interface Memory {
  /** Offers made in this visit. */
  offers: number;
  /** Bubbles the visitor closed in this visit. */
  closed: number;
  /** What he said already, so that he does not say it twice. */
  said: string[];
  weathered: boolean;
}
export const fresh = (): Memory => ({ offers: 0, closed: 0, said: [], weathered: false });

/** Between two movements nobody asked for. */
const AMBIENT_GAP = 12_000;
/** Between two articles he holds something up for, or two presses that mean something to him. */
const LOOKING_GAP = 3_500;
/** Between two bubbles nobody asked for. */
const OFFER_GAP = 45_000;
const MAX_OFFERS = 3;
/** Closing this many bubbles means: be quiet. */
const ENOUGH = 2;
/**
 * What he does while nothing happens: after how many seconds, and the choices he takes in turn. Late in the evening he
 * is tired. `once` comes first, and only once in a visit. Whoever reads beside a reader has his own.
 */
export const IDLE: { after: number; alone: Reaction[]; night?: Reaction[]; once?: Reaction; reading?: Reaction }[] = [
  { after: 6, alone: ["am-shift"] },
  { after: 22, alone: ["am-rock", "lean", "folded"], night: ["am-yawn"] },
  { after: 40, alone: ["climb", "look-around"], once: "am-knock", reading: "turn" },
  { after: 62, alone: ["am-yawn", "sneeze"], night: ["am-sleep"] },
  { after: 78, alone: ["am-shift"] },
  { after: 95, alone: ["coffee"], reading: "chuckle" },
  { after: 108, alone: ["am-shift"] },
  { after: 120, alone: ["am-sleep"] },
  { after: 190, alone: [], reading: "doze" },
];
/** From this hour, and until that one. */
const LATE = 21, EARLY = 6;
/** What he does when something is pressed, by what it says. The first one that fits counts. */
const MEANINGS: [RegExp, Reaction][] = [
  [/\b(play|pause|resume|episode)\b/i, "microphone"],
  [/\b(filter|sort|compare|versus)\b/i, "compare"],
  [/\b(calculat\w*|estimate)\b/i, "calculate"],
  [/\b(menu|sections?|contents|topics|categor\w+|index)\b/i, "present"],
  [/\b(more|expand|show all|details|open)\b/i, "lens"],
  [/\b(next|forward|skip)\b/i, "point"],
  [/\b(close|dismiss|back|less|cancel)\b/i, "easy"],
  [/\b(try again|retry|reload|refresh)\b/i, "hurry"],
];
/** Someone who spent less than this share of the reading time on the text did not read it. */
const SKIMMED = 0.3;

const REACTIONS: Record<string, Reaction> = {
  heart: "thanks", fire: "celebrate", bulb: "eureka", clap: "cheer", target: "approve",
};

function clip(text: string, length: number) {
  return text.length <= length ? text : `${text.slice(0, length - 1).trimEnd()}…`;
}

/** The object for what something is about, in his hand. */
function holding(text: string): Reaction | null {
  const thing = thingFor(text);
  return thing && `with-${thing}`;
}

/** What he does when a page opens and there is nothing to say. */
function settle(path: string, hour: number, title = ""): Reaction | null {
  if (path.startsWith("/p/")) return holding(title) ?? "read";
  if (path.startsWith("/podcast")) return "microphone";
  if (path.startsWith("/library")) return "sign";
  if (/^\/(archive|search|tags?|category)\b/.test(path)) return "search";
  if (path.startsWith("/review")) return "memo";
  if (path !== "/") return null;
  if (hour < 6 || hour >= 21) return "night";
  return hour < 10 ? "coffee" : null;
}

function weather({ temp, code, isDay }: { temp: number; code: number; isDay: boolean }): Reaction | null {
  if (code >= 51) return "rain";
  if (temp < 12) return "cold";
  return code <= 1 && isDay && temp >= 28 ? "sun" : null;
}

export function createDirector(memory: Memory = fresh()) {
  let moved = -Infinity, offered = -Infinity;
  let sections = 0, hammered = 0;
  const turns = new Map<number, number>();
  /** He sits beside someone who reads. */
  let seated = false;
  let mute = false;
  let last: { pose: Reaction; at: number } | null = null;

  /** Something useful to say, unless he said it before or has said enough. */
  function offer(key: string, now: number, say: string, act?: Act): Pick<Reply, "say" | "act"> {
    if (mute || memory.said.includes(key) || memory.closed >= ENOUGH || memory.offers >= MAX_OFFERS || now - offered < OFFER_GAP) return {};
    memory.said = [...memory.said, key].slice(-40);
    memory.offers++;
    offered = now;
    return { say, act };
  }
  /** A word of thanks for something the visitor did. It is short and does not count as an offer. */
  function word(key: string, say: string): Pick<Reply, "say"> {
    if (mute || memory.said.includes(key) || memory.closed >= ENOUGH) return {};
    memory.said = [...memory.said, key].slice(-40);
    return { say };
  }
  const direct = (pose: Reaction, words: Pick<Reply, "say" | "act"> = {}): Reply => ({ pose, direct: true, ...words });
  const ambient = (pose: Reaction | null, words: Pick<Reply, "say" | "act"> = {}): Reply | null => pose && { pose, direct: false, ...words };
  const walk = (slug: string, parts: number, now: number) => offer(`walk:${slug}`, now,
    parts > 1 ? `Short on time? I can walk you through this one in ${parts} parts.` : "Short on time? I can walk you through this one.",
    { label: "Walk me through it", walk: true });

  function answer(signal: Signal, now: number): Reply | null {
    switch (signal.type) {
      case "arrived": {
        const { path, title, hour, first, holiday, unfinished } = signal;
        if (!first) return ambient(settle(path, hour, title));
        const hello = holiday === "islamic" ? "lantern" : holiday === "festive" ? "celebrate" : "wave";
        return ambient(hello, path === "/" && unfinished
          ? offer("unfinished", now, `Welcome back. You were in the middle of “${clip(unfinished.title, 70)}”.`, { label: "Pick it up", href: `/p/${unfinished.slug}` })
          : {});
      }
      case "lost":
        return direct("puzzled", offer("lost", now, "This page is gone. Let’s find what you were after.", { label: "Search", href: "/search" }));
      case "weather": {
        const pose = memory.weathered ? null : weather(signal);
        if (pose) memory.weathered = true;
        return ambient(pose);
      }
      case "theme": return direct(signal.light ? "sun" : "night");
      case "reacted": return direct(REACTIONS[signal.key] ?? "approve");
      case "liked": return direct("approve");
      case "commenting": return ambient("typing");
      case "commented": return direct("sent", word("commented", "Thank you for joining the discussion."));
      case "subscribed": return direct("celebrate", word("subscribed", "One more step: confirm it from your inbox."));
      case "refused": return direct("caution");
      case "copied": return { ...direct("catch"), thrown: signal.what ?? "paper" };
      case "downloaded": return { ...direct("catch"), thrown: "book" };
      case "shared": return direct("paper-plane", word("shared", "Thanks for passing it on."));
      case "saved": return direct("pickup-book");
      case "selecting": return ambient("glance");
      case "highlighted": return direct("highlight");
      case "listening": return direct(signal.on ? "headphones" : "unplug");
      case "podcast-exercise": return direct("approve");
      case "reading":
        seated = signal.on;
        return direct(seated ? "company" : "standup");
      case "term": return direct("lens");
      case "noting": return direct("note");
      case "noted": return direct("noted");
      case "quoting": return direct("quote");
      case "sized": return direct(signal.larger ? "lens" : "mini");
      case "focused": return direct(signal.on ? "hush" : "easy");
      case "paced": return direct(signal.faster ? "hurry" : "easy");
      case "section": return ambient(sections++ % 3 === 2 ? "chuckle" : "turn");
      case "rereading": return ambient("think");
      case "stuck":
        return ambient("ponder", signal.terms.length
          ? offer(`stuck:${signal.slug}`, now, `Is this part hard going? I can explain ${named(signal.terms)}.`, { label: "Explain it", topic: { on: "part", text: signal.text } })
          : offer(`stuck:${signal.slug}`, now, "Is this part hard going? I can walk you through it, one page at a time.", { label: "Walk me through it", walk: true }));
      case "looking": return ambient(holding(signal.about) ?? "peek");
      case "undecided": return direct("am-coin");
      case "browsing": {
        const words = offer("pick", now, "Can’t choose? I can pick one for you.", { label: "Pick one for me", pick: true });
        return words.say ? direct("say-open", words) : null;
      }
      case "searching": return ambient("search");
      case "searched":
        if (signal.hits) return ambient("approve");
        return direct("puzzled", signal.term
          ? offer(`none:${signal.query.toLowerCase()}`, now, `No article for that, but I can explain ${named([signal.term.name])}.`, { label: "Explain it", topic: { on: "term", id: signal.term.id } })
          : offer(`none:${signal.query.toLowerCase()}`, now, `Nothing here for “${clip(signal.query, 40)}”. Shall I pick an article for you?`, { label: "Pick one for me", pick: true }));
      case "halfway":
        return signal.pace < SKIMMED / 2 ? direct("tell", walk(signal.slug, signal.parts, now)) : ambient("nod");
      case "finished": {
        const { slug, pace, parts, completed, streak, next } = signal;
        if (pace < SKIMMED) return direct("tell", walk(slug, parts, now));
        const count = completed >= 5 && completed % 5 === 0 ? `That makes ${completed} articles finished.`
          : streak >= 3 ? `You finished it, ${streak} days in a row.` : "You finished it.";
        return direct("cheer", offer(`finished:${slug}`, now, next ? `${count} Next: “${clip(next.title, 70)}”` : count,
          next && { label: "Read next", href: `/p/${next.slug}` }));
      }
      case "hammered": return direct(hammered++ % 2 ? "laugh" : "startle");
      case "clattered": return direct("ears");
      case "circled": return direct("dizzy");
      case "pressed": return ambient(MEANINGS.find(([words]) => words.test(signal.label))?.[1] ?? null);
      // Whoever reads is only looking something up, and he keeps his seat.
      case "leaving": return seated ? null : direct("goodbye");
      case "returned": return ambient(signal.away >= 60_000 ? "wave" : null);
      // Someone who reads often moves nothing for a while, and is not left for that.
      case "idle": {
        const { alone, night, once, reading } = IDLE[signal.stage - 1], { hour = 12 } = signal;
        if (seated) return ambient(reading ?? null);
        if (once && !memory.said.includes(once)) {
          memory.said = [...memory.said, once].slice(-40);
          return ambient(once);
        }
        const choices = night && (hour >= LATE || hour < EARLY) ? night : alone, turn = turns.get(signal.stage) ?? 0;
        turns.set(signal.stage, turn + 1);
        return ambient(choices[turn % choices.length] ?? null);
      }
      case "woke": return direct("wake");
      case "tool": return direct(answerTool(signal.event).pose);
    }
  }

  return {
    memory,
    /** `speech` is false when nothing he says would be seen. It is then kept for later. */
    decide(signal: Signal, now: number, speech = true): Reply | null {
      mute = !speech;
      // Sitting down beside a reader is no answer to anything, and takes no turn.
      if (signal.type === "reading") return answer(signal, now);
      // An offer is only made with a movement, so check that he may move before using one up.
      const quiet = ["arrived", "weather", "selecting", "looking", "pressed", "searching", "halfway", "section", "rereading"].includes(signal.type);
      if (quiet && now - moved < (signal.type === "looking" || signal.type === "pressed" ? LOOKING_GAP : AMBIENT_GAP) && !(signal.type === "arrived" && signal.first)) return null;
      const reply = answer(signal, now);
      if (!reply) return null;
      // Pressing the same button again and again is one conversation.
      if (last?.pose === reply.pose && now - last.at < 1_400 && !reply.say) return null;
      last = { pose: reply.pose, at: now };
      moved = now;
      return reply;
    },
    /** He had no time for this. What comes only once in a visit is still to come. */
    missed(pose: Reaction) { if (IDLE.some(({ once }) => once === pose)) memory.said = memory.said.filter((said) => said !== pose); },
    /** The visitor closed what he said. */
    closed() { memory.closed++; },
  };
}
export type Director = ReturnType<typeof createDirector>;
