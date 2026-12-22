import { describe, expect, it } from "vitest";
import { cards, type Piece } from "./cards";
import { explain, TERMS } from "./terms";
import { figures, illustrate } from "@/lib/illustrate";
import { isSolid } from "@/lib/engraving";

const h = (level = 2): Piece => ({ level, words: 4 });
const p = (words: number): Piece => ({ level: 0, words });

describe("the pages of a walk through an article", () => {
  it("gives every section a page and leaves nothing out", () => {
    const pieces = [p(40), h(), p(50), h(), p(60), h(), p(30), p(30)];
    const made = cards(pieces);
    expect(made).toEqual([
      { part: 0, from: 0, to: 1 }, { part: 1, from: 1, to: 3 }, { part: 2, from: 3, to: 5 }, { part: 3, from: 5, to: 8 },
    ]);
  });
  it("starts at part 1 when an article opens with a heading", () => {
    expect(cards([h(), p(40)])).toEqual([{ part: 1, from: 0, to: 2 }]);
  });
  it("breaks long sections, never right after a heading, and covers every block once", () => {
    const pieces = [h(), p(70), p(70), h(3), p(90), p(10), h(), h(3), p(200), p(12)];
    const made = cards(pieces);
    expect(made[0]).toEqual({ part: 1, from: 0, to: 2 });
    expect(made.map(({ from }) => from).slice(1)).toEqual(made.map(({ to }) => to).slice(0, -1));
    expect(made.at(-1)!.to).toBe(pieces.length);
    for (const { to } of made) expect(pieces[to - 1].level).toBe(0);
  });
  it("puts a leftover line back on the page before it", () => {
    expect(cards([h(), p(70), p(8)])).toEqual([{ part: 1, from: 0, to: 3 }]);
  });
  it("is empty for an empty article", () => expect(cards([])).toEqual([]));
});

describe("a figure for every part", () => {
  const html = ["Money", "Odds and ends", "Banks 🏦", "Something else", "Growth", "More of it"].map((name) => `<h2>${name}</h2><p>${"some ordinary text ".repeat(30)}</p>`).join("");
  it("keeps the figures in the text, repeats none and can all be turned in 3D", () => {
    for (const slug of ["a", "b", "c", "d"]) {
      const drawn = illustrate(`<p>Opening.</p>${html}`, slug), made = figures(drawn, slug);
      expect(made).toHaveLength(7);
      expect(new Set(made).size).toBe(7);
      expect(made.every(isSolid)).toBe(true);
      for (const [, figure] of drawn.matchAll(/data-figure="(\w+)"/g)) expect(made).toContain(figure);
    }
  });
  it("has one for the start even when an article opens with a heading", () => {
    expect(figures(illustrate(html, "a"), "a")).toHaveLength(7);
  });
});

describe("terms in both languages", () => {
  const found = (html: string) => [...explain(html).matchAll(/data-term="([^"]+)"[^>]*>([^<]+)</g)].map(([, id, word]) => [id, word]);
  it("marks the first mention only, and leaves the text as it was", () => {
    const html = "<p>Every API has a cost. An API is a door.</p><p>Machine learning helps.</p>";
    expect(found(html)).toEqual([["api", "API"], ["machine-learning", "Machine learning"]]);
    expect(explain(html).replace(/<\/?span[^>]*>/g, "")).toBe(html);
  });
  it("leaves links, headings, code and lookalikes alone", () => {
    expect(found('<h2>The API</h2><p><a href="/x">API</a> <code>API</code> a rag, a swift move, rapid, #API, api-key</p>')).toEqual([]);
  });
  it("prefers the longer term, and stays sparing", () => {
    expect(found("<p>Mind the customer churn.</p>")).toEqual([["churn", "customer churn"]]);
    const all = TERMS.map(({ words }) => `<p>About ${words[0]} today.</p>`).join("");
    expect(found(all)).toHaveLength(7);
  });
  it("says every term twice, briefly, without repeating a name", () => {
    expect(new Set(TERMS.map(({ id }) => id)).size).toBe(TERMS.length);
    for (const { business, technology } of TERMS) for (const text of [business, technology]) {
      expect(text.length).toBeGreaterThan(40);
      expect(text.length).toBeLessThan(190);
      expect(text).toMatch(/\.$/);
    }
  });
});
