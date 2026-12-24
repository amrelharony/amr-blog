import { sentences } from "./narration";

/** Ends that look like the end of a sentence and are not: "H.H.", "U.S.", "Dr.", "No." */
const SHORT = /(?:^|[\s(“"‘'])(?:(?:\p{Lu}\.)+|(?:Dr|Mr|Mrs|Ms|Prof|St|Jr|Sr|vs|Inc|Ltd|Corp|Co|No|e\.g|i\.e)\.)$/u;
/** "…in the U.S. The bank…" is two sentences after all. */
const OPENS = /^(?:The|This|That|These|Those|It|Its|In|On|At|A|An|But|And|As|For|From|With|While|When|How|Why|What|By|To|If|He|She|They|We|You|Our|Their|Your)\b/;

/**
 * The sentences of a summary, for the key takeaways. The narration cuts finer: it ends a
 * sentence at every initial and splits long ones, and its recordings depend on that.
 */
export function takeaways(summary: string): string[] {
  const points: string[] = [];
  let end = 0;
  for (const part of sentences(summary)) {
    const text = summary.slice(part.start, part.end), last = points.at(-1);
    const joined = !summary.slice(end, part.start).includes("\n");
    const goesOn = last !== undefined && joined && (SHORT.test(last) ? !OPENS.test(text) : !/[.!?…:][”"’')]*$/.test(last));
    if (goesOn) points[points.length - 1] = summary.slice(end - last.length, part.end);
    else points.push(text);
    end = part.end;
  }
  return points;
}
