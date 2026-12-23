import type { Reaction } from "@/components/Mascot";
import { thingFor } from "./things";

// What Amr does inside the tools of the site. Each tool tells what is under the visitor's
// hand or what was just done with it, and this decides on a movement and, for the pictures
// of data, a sentence that only says what the numbers say.

export type ToolEvent =
  /** A month in the archive's city. `rank` is its place among all months, 0 for the fullest. */
  | { tool: "archive"; month: string; year: number; count: number; days: number; rank: number; before?: { name: string; count: number } }
  /** A topic on the globe, and the one it shares the most articles with. */
  | { tool: "topics"; topic: string; count: number; rank: number; friend?: string }
  | { tool: "cases"; did: "first" | "exception" | "answer" }
  | { tool: "quote"; did: "opened" | "light" | "dark" | "saved" | "shared" | "linked" | "failed" }
  | { tool: "palette"; did: "typing" | "found" | "nothing" | "light" | "dark" | "auto"; query?: string }
  | { tool: "settings"; did: "light" | "dark" | "sepia" | "font" | "spacing" | "wider" | "narrower" | "figures" | "voice" | "reset" }
  | { tool: "term"; name: string }
  | { tool: "library"; did: "exported" | "imported" | "failed" | "removed" | "cleared" }
  | { tool: "pdf"; did: "opened" | "next" | "back" | "saved" | "failed" };

export interface ToolAnswer {
  pose: Reaction;
  say?: string;
}

const many = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "article" : "articles"}`;

function month({ month, year, count, days, rank, before }: Extract<ToolEvent, { tool: "archive" }>): ToolAnswer {
  const name = `${month} ${year}`;
  if (rank === 0) return { pose: "cheer", say: `${name} is the fullest month: ${many(count)}.` };
  if (count > days) return { pose: "gasp", say: `More than one a day in ${name}.` };
  if (count <= 2) return { pose: "mini", say: `A quiet month: ${many(count)}.` };
  if (before && before.count !== count) {
    const more = count - before.count;
    // The fuller month is the heavier one, and the later one is on the right.
    return { pose: more > 0 ? "weigh-right" : "weigh-left", say: `${Math.abs(more).toLocaleString("en-US")} ${more > 0 ? "more" : "fewer"} than ${before.name}.` };
  }
  return { pose: "present", say: `${many(count)} in ${name}. Each window is one.` };
}

function topic({ topic, count, rank, friend }: Extract<ToolEvent, { tool: "topics" }>): ToolAnswer {
  const thing = thingFor(topic);
  return {
    pose: thing ? `with-${thing}` : rank === 0 ? "cheer" : "present",
    say: rank === 0 ? `${topic[0].toUpperCase()}${topic.slice(1)} is the biggest topic here: ${many(count)}.`
      : friend ? `${many(count)}. It often comes with ${friend}.` : `${many(count)} about ${topic}.`,
  };
}

const CASES: Record<string, ToolAnswer> = {
  first: { pose: "watch", say: "A first check takes 3 minutes." },
  exception: { pose: "unsure", say: "An exception takes 11: the check, and 8 minutes more." },
  answer: { pose: "result", say: "Did you get 15 too?" },
};
const QUOTE: Record<string, ToolAnswer> = {
  opened: { pose: "quote" }, light: { pose: "sun" }, dark: { pose: "night" }, saved: { pose: "approve" },
  shared: { pose: "sent" }, linked: { pose: "nod" }, failed: { pose: "puzzled" },
};
const PALETTE: Record<string, ToolAnswer> = {
  typing: { pose: "search" }, found: { pose: "eureka" }, nothing: { pose: "puzzled" },
  light: { pose: "sun" }, dark: { pose: "night" }, auto: { pose: "nod" },
};
const SETTINGS: Record<string, ToolAnswer> = {
  light: { pose: "sun" }, dark: { pose: "night" }, sepia: { pose: "coffee" }, font: { pose: "write" }, spacing: { pose: "say-grow" },
  wider: { pose: "pull-right" }, narrower: { pose: "pull-left" }, figures: { pose: "drawn" }, voice: { pose: "listen" }, reset: { pose: "easy" },
};
const LIBRARY: Record<string, ToolAnswer> = {
  exported: { pose: "sent" }, imported: { pose: "pickup-book" }, failed: { pose: "wobble" }, removed: { pose: "nod" }, cleared: { pose: "easy" },
};
const PDF: Record<string, ToolAnswer> = {
  opened: { pose: "glasses" }, next: { pose: "leaf" }, back: { pose: "leafback" }, saved: { pose: "sign" }, failed: { pose: "puzzled" },
};

/** What a tool will probably ask him for once it is in use, so that his drawings are there in time. */
export const NEXT: Record<ToolEvent["tool"], Reaction[]> = {
  archive: ["weigh-right", "cheer", "gasp"],
  topics: ["cheer"],
  cases: ["unsure", "watch"],
  quote: ["quote", "sent"],
  palette: ["search"],
  settings: ["pull-right", "drawn"],
  term: ["explain"],
  library: ["sent", "pickup-book"],
  pdf: ["leaf"],
};

export function answerTool(event: ToolEvent): ToolAnswer {
  switch (event.tool) {
    case "archive": return month(event);
    case "topics": return topic(event);
    case "cases": return CASES[event.did];
    case "quote": return QUOTE[event.did];
    case "palette": {
      const thing = event.did === "typing" && event.query ? thingFor(event.query) : null;
      return thing ? { pose: `with-${thing}` } : PALETTE[event.did];
    }
    case "settings": return SETTINGS[event.did];
    case "term": {
      const thing = thingFor(event.name);
      return { pose: thing ? `with-${thing}` : "explain" };
    }
    case "library": return LIBRARY[event.did];
    case "pdf": return PDF[event.did];
  }
}
