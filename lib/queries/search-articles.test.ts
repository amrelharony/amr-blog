import { beforeEach, expect, it, vi } from "vitest";
import { getRelatedArticles, searchArticles } from "./articles";
import { createPublicClient } from "@/lib/supabase/public";

vi.mock("@/lib/supabase/public", () => ({ createPublicClient: vi.fn() }));

type Result = { data: unknown; error?: (Error & { code?: string }) | null };

const card = (id: string, title: string, over = {}) => ({
  id, title, slug: id, excerpt: "", tags: [], views: 0, created_at: "2026-01-01T00:00:00Z", ...over,
});

/** Each `from()` answers with the next result; every filter call is recorded. */
function stub(results: Result[], rpc?: Result) {
  const calls: [string, ...unknown[]][] = [];
  const call = vi.fn().mockResolvedValue(rpc ?? { data: [] });
  vi.mocked(createPublicClient).mockReturnValue({
    from: () => {
      const result = results.shift() ?? { data: [] };
      const query: Record<string, unknown> = {
        then: (done: (r: Result) => unknown) => Promise.resolve(result).then(done),
      };
      for (const name of ["select", "eq", "neq", "in", "order", "limit", "textSearch", "maybeSingle"]) {
        query[name] = (...args: unknown[]) => {
          calls.push([name, ...args]);
          return query;
        };
      }
      return query;
    },
    rpc: call,
  } as unknown as ReturnType<typeof createPublicClient>);
  return { calls, rpc: call };
}

beforeEach(() => vi.clearAllMocks());

it("searches the indexed column, never the article bodies", async () => {
  const { calls } = stub([{ data: [] }, { data: [] }]);
  await searchArticles("bank", 12, "Tech");
  const options = { type: "websearch", config: "english" };
  expect(calls.filter(([name]) => name === "textSearch")).toEqual([
    ["textSearch", "title", "bank", options],
    ["textSearch", "search_vector", "bank", options],
  ]);
  expect(calls.filter(([name, column]) => name === "eq" && column === "category")).toHaveLength(2);
});

it("puts articles with the words in their title first, and reads only the final bodies", async () => {
  const { calls } = stub([
    { data: [card("old", "The first bank")] },
    { data: [card("new", "Something else", { views: 900 }), card("old", "The first bank")] },
    { data: [{ id: "old", content: "old body" }] },
  ]);
  const found = await searchArticles("banks", 2);
  expect(found.map((a) => [a.id, a.content])).toEqual([["old", "old body"], ["new", ""]]);
  expect(calls).toContainEqual(["in", "id", ["old", "new"]]);
});

it("asks once more when the first search after a quiet time takes too long", async () => {
  const slow = () => ({ data: null, error: Object.assign(new Error("statement timeout"), { code: "57014" }) });
  stub([{ data: [] }, slow(), { data: [card("a", "A")] }]);
  expect((await searchArticles("bank")).map((x) => x.id)).toEqual(["a"]);

  const { calls } = stub([slow(), slow(), slow(), slow(), slow()]);
  await expect(searchArticles("bank")).rejects.toThrow("statement timeout");
  expect(calls.filter(([name]) => name === "textSearch")).toHaveLength(4);
});

it("reports a failed search instead of an empty one", async () => {
  stub([{ data: null, error: new Error("canceling statement due to statement timeout") }]);
  await expect(searchArticles("bank")).rejects.toThrow("statement timeout");
});

it("finds related articles through the vector index and leaves out the article itself", async () => {
  const { rpc } = stub(
    [{ data: { embedding: "[1,2]" } }],
    { data: [card("self", "Self"), card("a", "A"), card("b", "B"), card("c", "C")] },
  );
  const near = await getRelatedArticles({ id: "self", tags: [] }, 2);
  expect(rpc).toHaveBeenCalledWith("match_articles", { p_embedding: "[1,2]", p_count: 3 });
  expect(near.map((a) => a.id)).toEqual(["a", "b"]);
});

it("falls back to shared tags when the vector search fails", async () => {
  stub(
    [{ data: { embedding: "[1,2]" } }, { data: [card("x", "X"), card("y", "Y", { tags: ["AI"] })] }],
    { data: null, error: new Error("timeout") },
  );
  const near = await getRelatedArticles({ id: "self", tags: ["AI"] }, 1);
  expect(near.map((a) => a.id)).toEqual(["y"]);
});
