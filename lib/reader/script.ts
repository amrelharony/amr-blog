// What there is to say in an article, worked out on the server for scripts/record.py.
// The reader's player does the same in the browser (runsOf in components/reader/dom.ts).
import { parseDocument } from "htmlparser2";
import { sentences } from "./narration";
import { fingerprint, lettersBefore } from "./recording";

const BLOCK = new Set(["p", "li", "h2", "h3", "h4", "h5", "h6", "blockquote", "td", "th", "pre"]);

type Node = ReturnType<typeof parseDocument>["children"][number];

export interface ScriptLine {
  from: number;
  to: number;
  /** What to say. */
  spoken: string;
  /** What comes after it: the next sentence, another paragraph, or a new section. */
  then: "sentence" | "paragraph" | "section";
}

/** The lines of an article, and a fingerprint that changes with its text and with what is said of it. */
export function script(html: string): { text: string; lines: ScriptLine[] } {
  const runs: { block: Node; name: string; start: number; text: string }[] = [];
  let text = "";
  const walk = (nodes: readonly Node[], block: Node | null, silent: boolean) => {
    for (const node of nodes) {
      if (node.type === "text") {
        const last = runs.at(-1);
        if (block && !silent) {
          if (last?.block === block && last.start + last.text.length === text.length) last.text += node.data;
          else runs.push({ block, name: "name" in block ? block.name : "", start: text.length, text: node.data });
        }
        text += node.data;
      } else if ("attribs" in node) {
        const classes = (node.attribs.class ?? "").split(/\s+/);
        const own = BLOCK.has(node.name) || classes.includes("callout-title");
        walk(node.children, own ? node : block, silent || node.name === "pre" || classes.includes("lb-footnotes"));
      }
    }
  };
  walk(parseDocument(html).children, null, false);

  const before = lettersBefore(text);
  const lines = runs.flatMap(({ name, start, text: run }) =>
    sentences(run).map((sentence, i, all): ScriptLine & { name: string } => ({
      name,
      from: before[start + sentence.start],
      to: before[start + sentence.end],
      spoken: sentence.spoken.replace(/\s+/g, " "),
      then: i < all.length - 1 ? "sentence" : "paragraph",
    })));
  return {
    text: fingerprint(text + lines.map(({ spoken }) => spoken).join("")),
    lines: lines.map(({ name, ...line }, i) => ({
      ...line,
      then: /^h\d$/.test(lines[i + 1]?.name ?? "") || /^h\d$/.test(name) && line.then === "paragraph" ? "section" : line.then,
    })),
  };
}
