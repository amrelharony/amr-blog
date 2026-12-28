// Amr leaves his corner and works at the page itself: he jumps on a button, unrolls a menu, stamps a comment.
// What he can do there (public/amr-live/jobs), what tells him to go (components/errands), and how often he may.

export type Job = "press" | "stomp" | "land" | "hopoff" | "polish" | "lean" | "door" | "striker" | "letter" | "stamp" | "broom" | "missing" | "tick"
  | "crank" | "stuck" | "mend" | "haul" | "blind" | "bars" | "rope" | "over" | "carry" | "marker" | "ribbon" | "dj" | "curtain" | "curtain-off"
  | "chatopen" | "ask-high" | "ask-middle" | "ask-low" | "chatdeal" | "chatlean" | "push" | "lift" | "pole" | "torch" | "pluck" | "corner"
  | "pump" | "slider" | "sling" | "parcel" | "spin" | "fold";

/** He is on his way to something on the page, or works at it. */
export interface Errand {
  readonly name: Job;
  /** True once he has done it, and false if he never got there or was called away. */
  readonly done: Promise<boolean>;
  /** Something the movement should know (public/amr-live/moves.js). With `now` it does not wait for the end of a picture. */
  tell(more: Record<string, unknown>, now?: boolean): void;
  /** It should come to its end, through the pictures that lead there. */
  over(now?: boolean): void;
  /** There is no time for the end of it. */
  drop(): void;
}
export interface ErrandOptions {
  /** It answers what the visitor did. Anything else waits for a quiet moment and covers no words. */
  direct?: boolean;
  /** It may cover some words although nobody asked for it. */
  soft?: boolean;
  /** 1 for the side on which it was drawn, -1 for the other. Without it he takes the better one. */
  side?: 1 | -1;
  /** What the movement knows from the beginning. */
  state?: Record<string, unknown>;
  /** The place of a tool that he is in. He comes out of it for this, and goes back there. */
  from?: Element;
}

/** Seconds between two errands that nobody asked for. */
export const PAUSE = 25;

/** Remembers when he went for what, for as long as the page is open. */
export function createTurns(now: () => number = () => performance.now()) {
  const last = new Map<string, number>(), turns = new Map<string, number>();
  let asked = -Infinity;
  return {
    /** Whether he may go again. `every` are seconds, and Infinity means once. */
    free(key: string, every = 0, direct = false): boolean {
      return now() - (last.get(key) ?? -Infinity) >= every * 1000 && (direct || now() - asked >= PAUSE * 1000);
    },
    /** He went. */
    took(key: string, direct = false) {
      last.set(key, now());
      if (!direct) asked = now();
    },
    /** Seconds since he went for this, or Infinity. */
    since: (key: string): number => (now() - (last.get(key) ?? -Infinity)) / 1000,
    /** Different answers to the same thing take turns. `move` goes on to the next one. */
    turn<T>(key: string, options: readonly T[]): T { return options[(turns.get(key) ?? 0) % options.length]; },
    move(key: string) { turns.set(key, (turns.get(key) ?? 0) + 1); },
  };
}
export type Turns = ReturnType<typeof createTurns>;
