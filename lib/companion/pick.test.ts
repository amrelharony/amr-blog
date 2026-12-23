import { expect, test } from "vitest";
import type { ArticleCard } from "@/lib/types";
import { pickFor } from "./pick";

const article = (slug: string, tags: string[], views = 0) => ({ slug, title: slug.toUpperCase(), tags, views, created_at: "2026-12-01" }) as unknown as ArticleCard;
const pool = [article("a", ["ai"], 5), article("b", ["payments"], 90), article("c", ["payments", "ai"], 1), article("d", ["culture"], 40)];

test("a new reader gets one that others read", () => {
  expect(pickFor(pool, {}, [], () => 0)).toEqual({ slug: "b", title: "B", why: "Readers open this one a lot." });
});

test("a returning reader gets one on what they read, and hears why", () => {
  const history = { x: { slug: "x", tags: ["ai"], completed: true, last_read_at: new Date().toISOString() } };
  expect(pickFor(pool, history, [], () => 0)).toEqual({ slug: "a", title: "A", why: "You have been reading about ai." });
});

test("he never draws one that was read or drawn before", () => {
  const history = { b: { slug: "b", tags: ["payments"], progress: 30 } };
  const drawn: string[] = [];
  for (let next = pickFor(pool, history, drawn, () => .99); next; next = pickFor(pool, history, drawn, () => .99)) drawn.push(next.slug);
  expect(drawn.sort()).toEqual(["a", "c", "d"]);
});
