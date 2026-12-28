import type { ToolEvent } from "./tools";

// What a visitor just did, told to Amr. The part of the page that knows it calls tell();
// components/useCompanion.ts listens and lets the director decide on an answer.

export type Signal =
  /** A page was opened. The first one of a visit is a greeting. */
  | { type: "arrived"; path: string; title?: string; hour: number; first: boolean; holiday?: "islamic" | "festive"; unfinished?: { slug: string; title: string };
    /** How long it takes to read the article that was opened. */
    minutes?: number }
  | { type: "lost" }
  | { type: "weather"; temp: number; code: number; isDay: boolean }
  | { type: "theme"; light: boolean }
  | { type: "reacted"; key: string }
  | { type: "liked" }
  /** Writing a comment, or an address for the newsletter. */
  | { type: "commenting"; field?: "email" }
  /** `id` is that of the comment on the page (data-cid). */
  | { type: "commented"; id?: string }
  | { type: "subscribed" }
  /** `field` is what the server did not take. Without it something else went wrong. */
  | { type: "refused"; field?: "email" }
  /** Copied to the clipboard: words of the page, or its address. */
  | { type: "copied"; what?: "link" }
  /** A file was taken along. */
  | { type: "downloaded" }
  | { type: "shared" }
  | { type: "saved" }
  | { type: "selecting" }
  | { type: "highlighted" }
  | { type: "listening"; on: boolean }
  | { type: "podcast-exercise" }
  /** Someone settled down to read, or stopped. */
  | { type: "reading"; on: boolean }
  | { type: "term"; name: string }
  | { type: "noting" }
  | { type: "noted" }
  | { type: "quoting" }
  | { type: "sized"; larger: boolean }
  | { type: "focused"; on: boolean }
  | { type: "paced"; faster: boolean }
  | { type: "section" }
  | { type: "rereading" }
  /** Much longer on one paragraph than it takes to read. `terms` are the names of those he can explain in it. */
  | { type: "stuck"; slug: string; text: string; terms: string[] }
  /** Resting on an article in a list. `about` is its title, and whatever else is on it. */
  | { type: "looking"; about: string }
  /** Going back and forth between two articles of a list. */
  | { type: "undecided" }
  /** Going through a list of articles for a while without opening one. */
  | { type: "browsing" }
  | { type: "searching" }
  /** `term` is one that he can explain, for a search that found nothing. */
  | { type: "searched"; query: string; hits: number; term?: { id: string; name: string } }
  /** Half of an article went by. `pace` is the share of its reading time that was spent on it. */
  | { type: "halfway"; slug: string; pace: number; parts: number }
  | { type: "finished"; slug: string; pace: number; parts: number; completed: number; streak: number; next?: { slug: string; title: string };
    /** It was the last part of a series. */
    ends?: boolean }
  | { type: "hammered" }
  /** Many presses all over the page, one after the other. */
  | { type: "clattered" }
  /** The pointer goes round and round. */
  | { type: "circled" }
  /** Something without an answer of its own was pressed. `label` is what it says. */
  | { type: "pressed"; label: string }
  | { type: "leaving" }
  | { type: "returned"; away: number }
  /** Nothing has moved for a while. The stages come one after the other (IDLE in director.ts). */
  | { type: "idle"; stage: number; hour?: number }
  | { type: "woke" }
  /** Something was done with a tool that he does not stand in. */
  | { type: "tool"; event: ToolEvent };

type Listener = (signal: Signal) => void;
let listener: Listener | null = null;
/** Whoever stands in front of him, as in the walk through. It says whether it took the signal. */
let front: ((signal: Signal) => boolean)[] = [];
let waiting: Signal[] = [];

export function tell(signal: Signal) {
  // The last to come is the closest to the visitor.
  if (front.findLast((take) => take(signal))) return;
  if (listener) listener(signal);
  // He may still be loading. A page tells only one or two things before that.
  else waiting = [...waiting, signal].slice(-4);
}

export function onTell(next: Listener): () => void {
  listener = next;
  const missed = waiting;
  waiting = [];
  missed.forEach(next);
  return () => {
    if (listener === next) listener = null;
  };
}

export function onTellFirst(next: (signal: Signal) => boolean): () => void {
  front = [...front, next];
  return () => { front = front.filter((other) => other !== next); };
}
