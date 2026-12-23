import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { supports } from "../../public/amr-live/live.js";
import { goInside, isInside } from "./place";
import { answerTool, NEXT, type ToolEvent } from "./tools";

const month = (count: number, rank: number, before?: { name: string; count: number }): ToolEvent =>
  ({ tool: "archive", month: "March", year: 2025, count, days: 31, rank, before });

test("a month of the archive gets the sentence that its number deserves", () => {
  expect(answerTool(month(62, 0))).toEqual({ pose: "cheer", say: "March 2025 is the fullest month: 62 articles." });
  expect(answerTool(month(40, 3)).say).toBe("More than one a day in March 2025.");
  expect(answerTool(month(1, 40)).say).toBe("A quiet month: 1 article.");
  expect(answerTool(month(12, 9, { name: "May 2024", count: 20 })).say).toBe("8 fewer than May 2024.");
  expect(answerTool(month(12, 9, { name: "May 2024", count: 20 })).pose).toBe("weigh-left");
  expect(answerTool(month(22, 9, { name: "May 2024", count: 20 })).pose).toBe("weigh-right");
  expect(answerTool(month(12, 9, { name: "May 2024", count: 12 })).pose).toBe("present");
});

test("a topic is shown with what it is about, and with its closest neighbour", () => {
  expect(answerTool({ tool: "topics", topic: "blockchain", count: 1200, rank: 4, friend: "payments" }))
    .toEqual({ pose: "with-chain", say: "1,200 articles. It often comes with payments." });
  expect(answerTool({ tool: "topics", topic: "fintech", count: 2000, rank: 0 }).say).toBe("Fintech is the biggest topic here: 2,000 articles.");
});

test("he holds up what is searched for, and scratches his head when there is nothing", () => {
  expect(answerTool({ tool: "palette", did: "typing", query: "credit card fees" }).pose).toBe("with-card");
  expect(answerTool({ tool: "palette", did: "typing", query: "hello" }).pose).toBe("search");
  expect(answerTool({ tool: "palette", did: "nothing" }).pose).toBe("puzzled");
});

test("he can do everything the tools ask for", () => {
  const source = readFileSync(new URL("./tools.ts", import.meta.url), "utf8");
  const poses = [...source.matchAll(/pose: (?:more > 0 \? "([\w-]+)" : )?"([\w-]+)"/g)].flatMap(([, one, other]) => (one ? [one, other] : [other])).concat(Object.values(NEXT).flat());
  expect(new Set(poses).size).toBeGreaterThan(20);
  for (const pose of poses) expect(supports(pose), pose).toBe(true);
});

test("he is back in his corner when the last tool has let him go", () => {
  const first = goInside(), second = goInside();
  first();
  first();
  expect(isInside()).toBe(true);
  second();
  expect(isInside()).toBe(false);
});
