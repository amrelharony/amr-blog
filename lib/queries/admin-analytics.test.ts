import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { allPages, articleFacts, articleNames, readingTotals } from "./admin-analytics";

/** A table of `size` rows that answers in ranges, as PostgREST does. */
const table = (size: number, broken = -1) => {
  const asked: [number, number, boolean][] = [];
  const page = async (from: number, to: number, first: boolean) => {
    asked.push([from, to, first]);
    if (asked.length - 1 === broken) return { data: null, error: new Error("timeout") };
    return { data: Array.from({ length: Math.max(0, Math.min(size, to + 1) - from) }, (_, i) => from + i), error: null, ...(first ? { count: size } : {}) };
  };
  return { asked, page };
};

describe("allPages", () => {
  it("reads past the thousand rows of one answer, each row once", async () => {
    const t = table(3128);
    const rows = await allPages<number>(t.page);
    expect(rows).toHaveLength(3128);
    expect(new Set(rows).size).toBe(3128);
    expect(t.asked).toEqual([[0, 999, true], [1000, 1999, false], [2000, 2999, false], [3000, 3999, false]]);
  });
  it("asks once for a short table and for an empty one", async () => {
    const short = table(1000), empty = table(0);
    expect(await allPages(short.page)).toHaveLength(1000);
    expect(await allPages(empty.page)).toEqual([]);
    expect([short.asked.length, empty.asked.length]).toEqual([1, 1]);
  });
  it("fails rather than returning a part", async () => {
    await expect(allPages(table(3128, 0).page)).rejects.toThrow("timeout");
    await expect(allPages(table(3128, 2).page)).rejects.toThrow("timeout");
  });
});

/** Just enough of a client: every step of a query gives the query, which resolves to `answer`. */
const client = (answer: () => unknown) => {
  const calls: string[][] = [];
  const query: object = new Proxy({}, {
    get: (_, key) => (key === "then" ? (done: (v: unknown) => void) => done(answer())
      : (...args: unknown[]) => { calls.push([String(key), JSON.stringify(args)]); return query; }),
  });
  return { calls, sb: { from: () => query, rpc: () => query } as unknown as SupabaseClient };
};

describe("articleFacts", () => {
  it("remembers the articles for three minutes, but never a failure", async () => {
    let fail = true, asked = 0;
    const { sb } = client(() => { asked++; return fail ? { data: null, error: new Error("down") } : { data: [{ id: "a" }], error: null, count: 1 }; });
    await expect(articleFacts(sb, 0)).rejects.toThrow("down");
    fail = false;
    expect(await articleFacts(sb, 1000)).toEqual([{ id: "a" }]);
    await articleFacts(sb, 100_000);
    expect(asked).toBe(2);
    await articleFacts(sb, 1000 + 3 * 60_000);
    expect(asked).toBe(3);
  });
});

describe("articleNames", () => {
  it("asks in lots and only once for each article", async () => {
    const { sb, calls } = client(() => ({ data: [{ id: "id0", title: "First" }], error: null }));
    const ids = Array.from({ length: 100 }, (_, i) => `id${i}`);
    const names = await articleNames(sb, [...ids, "id0"]);
    const lots = calls.filter(([step]) => step === "in").map(([, args]) => (JSON.parse(args) as [string, string[]])[1].length);
    expect(lots).toEqual([80, 20]);
    expect(names.get("id0")?.title).toBe("First");
    expect((await articleNames(sb, [])).size).toBe(0);
  });
});

describe("readingTotals", () => {
  it("gives zeros for an empty table and throws when it may not be read", async () => {
    expect(await readingTotals(client(() => ({ data: [{ reads: 0, readers: 0, avg_progress: null }], error: null })).sb)).toEqual({ reads: 0, readers: 0, progress: 0, seconds: 0, finished: 0 });
    await expect(readingTotals(client(() => ({ data: null, error: new Error("not authorized") })).sb)).rejects.toThrow("not authorized");
  });
});
