import { describe, it, expect } from "vitest";
import { matchQuery, buildContext, matchedCats } from "./match";
import kb from "./kb-docs.json";

describe("matchQuery", () => {
  it("returns the welcome state for an empty query", () => {
    expect(matchQuery("   ").confidence).toBe("welcome");
    expect(matchQuery("").matches).toEqual([]);
  });

  it("matches a known topic with a real score", () => {
    const r = matchQuery("tell me about agile and scrum");
    expect(r.topScore).toBeGreaterThan(0);
    expect(r.matches.length).toBeGreaterThan(0);
    expect(Number.isFinite(r.topScore)).toBe(true);
  });

  // The synonym/frequency maps are indexed by ngrams built from the visitor's own
  // message. As plain `{}` they resolved these keys through Object.prototype:
  // SYNONYMS["constructor"] handed back the Object constructor, which passed the
  // truthiness check and then threw "syns is not iterable" — a 500 on /api/chat for
  // any message containing the word.
  it.each(["constructor", "__proto__", "toString", "valueOf", "hasOwnProperty"])(
    "does not crash on a query containing %s",
    (word) => {
      expect(() => matchQuery(`what about ${word} here`)).not.toThrow();
    },
  );

  it("scores stay finite when a query term shadows a prototype member", () => {
    const r = matchQuery("constructor agile scrum");
    expect(Number.isNaN(r.topScore)).toBe(false);
  });

  it("buildContext and matchedCats tolerate the same input", () => {
    const r = matchQuery("__proto__ constructor");
    expect(typeof buildContext(r)).toBe("string");
    expect(Array.isArray(matchedCats(r))).toBe(true);
  });

  it.each(["hi", "Hey!", "Hello Amr", "good morning"])("answers the greeting %s without article text", (q) => {
    const r = matchQuery(q);
    expect(r.matches.map((m) => m.entry.cat)).toEqual(["identity"]);
    expect(buildContext(r)).toContain("Fintech Bilinguals");
  });

  it("does not match a two-letter word inside a longer key", () => {
    const keys = matchQuery("hi scrum").matches.flatMap((m) => m.entry.keys);
    expect(keys).not.toContain("chips");
    expect(keys).not.toContain("china");
  });

  it("describes this site, not the portfolio, and never as a blog", () => {
    expect(buildContext(matchQuery("what is this website"))).toMatch(/You're on Fintech Bilinguals/);
    const own = (kb as { cat: string; answer: string }[]).filter((e) => e.cat !== "article");
    expect(own.filter((e) => /\bblog|terminal/i.test(e.answer))).toEqual([]);
  });
});
