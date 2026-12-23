// What a visitor just did, told to Amr. The part of the page that knows it calls tell();
// components/useCompanion.ts listens and lets the director decide on an answer.

export type Signal =
  /** A page was opened. The first one of a visit is a greeting. */
  | { type: "arrived"; path: string; hour: number; first: boolean; holiday?: "islamic" | "festive"; unfinished?: { slug: string; title: string } }
  | { type: "lost" }
  | { type: "weather"; temp: number; code: number; isDay: boolean }
  | { type: "theme"; light: boolean }
  | { type: "reacted"; key: string }
  | { type: "liked" }
  | { type: "commenting" }
  | { type: "commented" }
  | { type: "subscribed" }
  | { type: "refused" }
  | { type: "copied" }
  | { type: "shared" }
  | { type: "saved" }
  | { type: "selecting" }
  | { type: "highlighted" }
  | { type: "listening"; on: boolean }
  | { type: "looking"; at: "card" }
  | { type: "searching" }
  | { type: "searched"; query: string; hits: number }
  /** Half of an article went by. `pace` is the share of its reading time that was spent on it. */
  | { type: "halfway"; slug: string; pace: number; parts: number }
  | { type: "finished"; slug: string; pace: number; parts: number; completed: number; streak: number; next?: { slug: string; title: string } }
  | { type: "hammered" }
  | { type: "leaving" }
  | { type: "returned"; away: number }
  /** Nothing has moved for a while. The stages come one after the other. */
  | { type: "idle"; stage: 1 | 2 | 3 }
  | { type: "woke" };

type Listener = (signal: Signal) => void;
let listener: Listener | null = null;
let waiting: Signal[] = [];

export function tell(signal: Signal) {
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
