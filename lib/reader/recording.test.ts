import { describe, expect, it } from "vitest";
import { renderArticleHtml } from "@/lib/markdown/parse";
import { fingerprint, lettersBefore, placeLines, releaseOf, wordTimes } from "./recording";
import { script } from "./script";

describe("recordings", () => {
  it("fingerprints what is written and not how it is spaced", () => {
    expect(fingerprint("One two.\n\nThree")).toBe(fingerprint(" One  two. Three "));
    expect(fingerprint("One two.")).not.toBe(fingerprint("One twos."));
    expect(fingerprint("One two.")).not.toBe(fingerprint("one two."));
  });
  it("spreads articles over sixteen releases", () => {
    const releases = new Set(Array.from({ length: 400 }, (_, i) => releaseOf(`article-${i}`)));
    expect(releases.size).toBe(16);
    expect(releaseOf("article-1")).toMatch(/^voice-\d+$/);
  });
  it("finds its sentences again in a page that is spaced otherwise", () => {
    const written = "First one.\nSecond one here.", shown = "\n  First one.\n\n\n Second  one here.\n";
    const before = lettersBefore(written), start = written.indexOf("Second");
    const [line] = placeLines([[before[start], before[written.length], 1, 2]], shown);
    expect(shown.slice(line.start, line.end)).toBe("Second  one here.");
    expect(placeLines([[0, 500, 0, 1]], shown)).toEqual([]);
  });
  it("times words by their length, or as the voice reported them", () => {
    const words = wordTimes("A considerable 53% rise", { at: 10, until: 14 });
    expect(words.map(({ index }) => index)).toEqual([0, 2, 15, 19]);
    expect(words[0].at).toBe(10);
    expect(words[2].at - words[1].at).toBeGreaterThan(words[1].at - words[0].at);
    expect(words[3].at).toBeLessThan(14);
    expect(wordTimes("Two words", { at: 3, until: 5, words: [0.1, 0.9] }).map(({ at }) => at)).toEqual([3.1, 3.9]);
    // Fewer words than the sentence has: the report is of no use.
    expect(wordTimes("Two words", { at: 3, until: 5, words: [0.1] })[0].at).toBe(3);
  });
});

describe("script", () => {
  const html = renderArticleHtml("Intro here. Two sentences 🚀\n\n## A heading\n\n- One **bold** item\n- Another\n\n```\nlet code = 1;\n```\n\n> Said she.\n\n#Tag #Other");
  const { text, lines } = script(html);
  it("says paragraphs, headings and lists, and leaves out code, signs and hashtags", () => {
    expect(lines.map(({ spoken }) => spoken)).toEqual(["Intro here.", "Two sentences", "A heading", "One bold item", "Another", "Said she."]);
  });
  it("knows what comes next", () => {
    expect(lines.slice(0, 4).map(({ then }) => then)).toEqual(["sentence", "section", "section", "paragraph"]);
  });
  it("counts places that fit the text it was made from", () => {
    const shown = html.replace(/<[^>]*>/g, "").replaceAll("&gt;", ">");
    expect(fingerprint(shown + lines.map(({ spoken }) => spoken).join(""))).toBe(text);
    const placed = placeLines(lines.map(({ from, to }) => [from, to, 0, 1]), shown);
    expect(placed.map(({ start, end }) => shown.slice(start, end))).toEqual(lines.map(({ spoken }) => spoken));
  });
});
