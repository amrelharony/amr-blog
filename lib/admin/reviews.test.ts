import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { byEnd, isToken, linksOf, openReview, remarks, wasKept, type ReviewLink } from "./reviews";

const TOKEN = "11111111-1111-4111-8111-111111111111";
const NOW = Date.parse("2026-12-24T10:00:00Z");
const LATER = "2026-12-29T10:00:00Z", BEFORE = "2026-12-20T10:00:00Z";

type Answer = { data: unknown; error: { message: string } | null };
/** A database that answers per table and writes down what it was asked. */
function database(answers: Record<string, Answer>) {
  const asked: { table: string; columns: string; where: [string, unknown][] }[] = [];
  const sb = {
    from(table: string) {
      const ask = { table, columns: "", where: [] as [string, unknown][] };
      asked.push(ask);
      const answer = Promise.resolve(answers[table] ?? { data: null, error: null });
      const q = {
        select(columns: string) { ask.columns = columns; return q; },
        eq(column: string, value: unknown) { ask.where.push([column, value]); return q; },
        order: () => q, limit: () => answer, maybeSingle: () => answer,
      };
      return q;
    },
  };
  return { sb: sb as unknown as SupabaseClient, asked };
}
const link = (over = {}) => ({ data: { article_id: "a1", comments: [], expires_at: LATER, ...over }, error: null });
const article = (over = {}) => ({ data: { title: "Open banking", slug: "open-banking", excerpt: null, content: "Text", tldr: " Short. ", published: false, ...over }, error: null });

describe("isToken", () => {
  it("takes what crypto.randomUUID makes and nothing else", () => {
    expect(isToken(crypto.randomUUID())).toBe(true);
    for (const v of ["", "abc", TOKEN + "0", ` ${TOKEN}`, `${TOKEN}\n`, TOKEN.replace("1", "*"), "%", null, undefined, 5, [TOKEN]]) expect(isToken(v)).toBe(false);
  });
});

describe("remarks", () => {
  it("reads them oldest first, whatever order they were kept in", () => {
    expect(remarks([
      { text: "Second", reviewer: "Hany", paragraph_index: 0, created_at: "2026-12-23T10:00:00Z" },
      { text: "First", reviewer: "Dina", created_at: "2026-12-22T10:00:00Z" },
    ])).toEqual([
      { text: "First", name: "Dina", at: "2026-12-22T10:00:00Z" },
      { text: "Second", name: "Hany", at: "2026-12-23T10:00:00Z" },
    ]);
  });
  it("gives a name to those without one, and no time where it can't be read", () => {
    expect(remarks([{ text: " Good ", reviewer: "  ", created_at: "yesterday" }])).toEqual([{ text: "Good", name: "Reviewer", at: null }]);
  });
  it("leaves out what is not a remark", () => {
    expect(remarks([null, 3, "x", {}, { text: "" }, { text: 5 }, { reviewer: "Dina" }])).toEqual([]);
    for (const v of [null, undefined, {}, "[]"]) expect(remarks(v)).toEqual([]);
  });
});

describe("wasKept", () => {
  const one = { name: "Dina", text: "Good", at: null };
  it("finds the new remark among those kept", () => {
    expect(wasKept({ name: " Dina ", text: "Good " }, [], [one])).toBe(true);
    expect(wasKept({ name: "", text: "Good" }, [], [{ ...one, name: "Reviewer" }])).toBe(true);
    expect(wasKept({ name: "Dina", text: "Bad" }, [], [one])).toBe(false);
  });
  it("is not fooled by the same words from before", () => {
    expect(wasKept(one, [one], [one])).toBe(false);
    expect(wasKept(one, [one], [one, one])).toBe(true);
  });
});

describe("byEnd", () => {
  const at = (token: string, made: string, ends: string): ReviewLink => ({ token, made, ends, remarks: [] });
  it("parts the links that work from those that ended, newest first", () => {
    const { open, ended } = byEnd([
      at("a", "2026-12-20T00:00:00Z", LATER), at("b", "2026-12-23T00:00:00Z", LATER),
      at("c", "2026-12-01T00:00:00Z", BEFORE), at("d", "2026-12-02T00:00:00Z", new Date(NOW).toISOString()),
    ], NOW);
    expect(open.map((l) => l.token)).toEqual(["b", "a"]);
    expect(ended.map((l) => l.token)).toEqual(["d", "c"]);
  });
});

describe("openReview", () => {
  const ANY = () => true;
  it("says nothing about a link whose signature was made for another draft", async () => {
    const { sb } = database({ article_reviews: link(), longform_articles: { data: null, error: null } as never });
    expect(await openReview(sb, TOKEN, () => false, NOW)).toEqual({ state: "unknown" });
  });
  it("gives the draft behind a link that works", async () => {
    const { sb, asked } = database({ article_reviews: link({ comments: [{ text: "Good", reviewer: "Dina" }] }), longform_articles: article() });
    expect(await openReview(sb, TOKEN, ANY, NOW)).toEqual({
      state: "open", ends: LATER, remarks: [{ text: "Good", name: "Dina", at: null }],
      draft: { title: "Open banking", slug: "open-banking", excerpt: "", content: "Text", summary: "Short.", live: false },
    });
    expect(asked.map((a) => a.where)).toEqual([[["review_token", TOKEN]], [["id", "a1"]]]);
    expect(asked[1].columns).not.toContain("*");
  });
  it("asks nothing for what can't be a link", async () => {
    const { sb, asked } = database({});
    expect(await openReview(sb, "x' or 1=1", ANY, NOW)).toEqual({ state: "unknown" });
    expect(asked).toEqual([]);
  });
  it("never reads the article once the link has ended", async () => {
    for (const ends of [BEFORE, new Date(NOW).toISOString(), null]) {
      const { sb, asked } = database({ article_reviews: link({ expires_at: ends }), longform_articles: article() });
      expect(await openReview(sb, TOKEN, ANY, NOW)).toEqual({ state: "ended", ends });
      expect(asked.map((a) => a.table)).toEqual(["article_reviews"]);
    }
  });
  it("tells a link that does not exist from a database that does not answer", async () => {
    expect(await openReview(database({}).sb, TOKEN, ANY, NOW)).toEqual({ state: "unknown" });
    expect(await openReview(database({ article_reviews: link() }).sb, TOKEN, ANY, NOW)).toEqual({ state: "unknown" });
    const bad = { data: null, error: { message: "timeout" } };
    expect(await openReview(database({ article_reviews: bad }).sb, TOKEN, ANY, NOW)).toEqual({ state: "failed", why: "timeout" });
    expect(await openReview(database({ article_reviews: link(), longform_articles: bad }).sb, TOKEN, ANY, NOW)).toEqual({ state: "failed", why: "timeout" });
  });
});

describe("linksOf", () => {
  it("lists an article's links with their remarks", async () => {
    const { sb, asked } = database({ article_reviews: { data: [{ review_token: TOKEN, created_at: BEFORE, expires_at: LATER, comments: null }], error: null } });
    expect(await linksOf(sb, "a1")).toEqual([{ token: TOKEN, made: BEFORE, ends: LATER, remarks: [] }]);
    expect(asked[0].where).toEqual([["article_id", "a1"]]);
  });
  it("throws where the table can't be read", async () => {
    await expect(linksOf(database({ article_reviews: { data: null, error: { message: "permission denied" } } }).sb, "a1")).rejects.toThrow("permission denied");
  });
});
