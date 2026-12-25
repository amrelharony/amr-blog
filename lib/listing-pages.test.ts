import { readFileSync, readdirSync } from "node:fs";
import { expect, it, vi } from "vitest";

const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a) }));

import { revalidateListings } from "@/lib/listing-pages";

it("covers every cached page and feed, apart from those with a helper of their own", () => {
  revalidateListings();
  const covered = new Set(revalidatePath.mock.calls.map(([path]) => path));
  const cached = (readdirSync("app", { recursive: true }) as string[])
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => /(^|\/)(page\.tsx|route\.ts)$/.test(file) && !file.startsWith("api/"))
    .filter((file) => /^export const revalidate\b/m.test(readFileSync(`app/${file}`, "utf8")))
    .map((file) => `/${file.replace(/\/?(page\.tsx|route\.ts)$/, "")}`);
  expect(cached.length).toBeGreaterThan(10);
  const elsewhere = ["/p/[slug]", "/tag/[tag]", "/feed/tag/[tag]", "/thoughts", "/podcast"];
  expect(cached.filter((path) => !covered.has(path)).sort()).toEqual(elsewhere.sort());
});
