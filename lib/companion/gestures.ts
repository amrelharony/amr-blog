// How Amr says a sentence while he reads an article to someone. The poses are the
// `say-` ones of public/amr-279/renderer.js.

export type Gesture = "open" | "point" | "up" | "two" | "three" | "small" | "grow" | "care" | "ask" | "heart" | "calm" | "firm"
  | "jacket" | "clap" | "easy" | "down";

/** The first that fits. A warning matters more than a number, and a number more than a word about people. */
const MEANING: [Gesture, RegExp][] = [
  ["ask", /[?؟]["”’)\s]*$/],
  ["care", /\b(risk(s|y)?|fraud\w*|fail(s|ed|ure|ures|ing)?|dangers?|dangerous|threats?|attack\w*|breach\w*|warnings?|mistakes?|avoid|beware|cris[ie]s|lose|losing|loss(es)?|never)\b/i],
  ["three", /\b(three|third(ly)?)\b/i],
  ["two", /\b(two|both|second(ly)?|twice)\b/i],
  ["clap", /\b(congratulat\w*|celebrat\w*|well done|bravo)\b/i],
  ["grow", /\b(gr(ow|ows|owing|owth|ew)|scal(e|es|ing)|billions?|millions?|increas\w*|ris(e|es|ing)|faster|stronger|success\w*|boost\w*|doubled?|leap)\b/i],
  ["small", /\d\s?%|\b(per ?cent|small(er|est)?|tiny|minor|details?|fraction|fewer|less)\b/i],
  ["heart", /\b(customers?|people|trust(ed|s)?|humans?|teams?|empathy|communit(y|ies)|famil(y|ies)|together)\b/i],
  ["firm", /\b(must|build(s|ing)?|built|ship(s|ped)?|deliver\w*|commit\w*|decid\w*|decisions?|execut(e|es|ed|ion))\b/i],
  ["up", /\b(important|key|remember|ideas?|insights?|imagine|future|because|why|secret|lesson)\b/i],
  ["calm", /\b(simpl[ey]|slow(ly)?|balance\w*|patien\w*|quiet\w*|wait(ing)?|think(ing)?|steady)\b/i],
];
/** For sentences that say nothing of the kind. */
const PLAIN: Gesture[] = ["open", "easy", "point", "jacket", "calm"];

/** What a sentence asks of his hands, or null. `last` is what they do now, and is not done twice in a row. */
export function meaning(sentence: string, last?: Gesture): Gesture | null {
  return MEANING.find(([gesture, words]) => gesture !== last && words.test(sentence))?.[0] ?? null;
}
export function gestureFor(sentence: string, index: number, last?: Gesture): Gesture {
  const plain = PLAIN[index % PLAIN.length];
  return meaning(sentence, last) ?? (plain === last ? PLAIN[(index + 1) % PLAIN.length] : plain);
}
