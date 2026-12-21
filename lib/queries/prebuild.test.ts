import { expect, it, vi } from "vitest";
import { getAllPublishedForSitemap, getPrebuiltArticleSlugs } from "./articles";
import { createPublicClient } from "@/lib/supabase/public";

vi.mock("@/lib/supabase/public", () => ({ createPublicClient: vi.fn() }));

function stub() {
  const result = {
    data: [] as { slug: string }[],
    error: null as Error | null,
  };
  const query = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue(result), range: vi.fn().mockResolvedValue(result),
  };
  vi.mocked(createPublicClient).mockReturnValue({ from: () => query } as unknown as ReturnType<typeof createPublicClient>);
  return query;
}

it("prebuilds only bounded, public, deterministic windows and avoids duplicate slugs", async () => {
  const query = stub();
  query.limit
    .mockResolvedValueOnce({ data: [{ slug: "new" }, { slug: "shared" }] })
    .mockResolvedValueOnce({ data: [{ slug: "shared" }, { slug: "popular" }] });
  expect(await getPrebuiltArticleSlugs()).toEqual(["new", "shared", "popular"]);
  expect(query.limit.mock.calls).toEqual([[192], [128]]);
  expect(query.eq.mock.calls).toEqual([["published", true], ["published", true]]);
  expect(query.order.mock.calls.map(([column]) => column)).toEqual(["created_at", "id", "views", "id"]);
});

it("retains an exhaustive sitemap independently of the article build limit", async () => {
  const query = stub();
  const full = Array.from({ length: 1000 }, (_, i) => ({ slug: String(i) }));
  query.range.mockResolvedValueOnce({ data: full }).mockResolvedValueOnce({ data: [{ slug: "oldest" }] });
  const rows = await getAllPublishedForSitemap();
  expect(rows).toHaveLength(1001);
  expect(rows.at(-1)?.slug).toBe("oldest");
  expect(query.limit).not.toHaveBeenCalled();
  expect(query.range.mock.calls).toEqual([[0, 999], [1000, 1999]]);
});

it("does not silently deploy an empty archive on read errors", async () => {
  const query = stub();
  query.limit.mockResolvedValueOnce({ data: null, error: new Error("unavailable") });
  await expect(getPrebuiltArticleSlugs()).rejects.toThrow("unavailable");
});
