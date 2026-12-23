import { expect, test } from "vitest";
import { createTalker, spoken } from "./talker";

const drain = (talker: ReturnType<typeof createTalker>) => {
  const said = [];
  for (let next = talker.next(); next; next = talker.next()) said.push(next);
  return said;
};

test("only the words of Markdown are said", () => {
  expect(spoken("## Open **banking**\n- [Read this](https://example.test/a) now\n1. `APIs`")).toBe("Open banking\nRead this now\nAPIs");
  expect(spoken("```js\nlet a\n```\nDone")).toBe("Done");
});

test("he waits for a word that is still arriving", () => {
  const talker = createTalker();
  talker.hear("Open banking.\nIt le");
  expect(drain(talker).map(({ word }) => word)).toEqual(["Open", "banking."]);
  // Too little of the next sentence to know what it is about.
  talker.hear("Open banking.\nIt lets other compan");
  expect(drain(talker)).toEqual([]);
  talker.hear("Open banking.\nIt lets other companies see yo");
  expect(drain(talker).map(({ word }) => word)).toEqual(["It", "lets", "other", "companies", "see"]);
  talker.hear("Open banking.\nIt lets other companies see your account", true);
  expect(drain(talker).map(({ word }) => word)).toEqual(["your", "account"]);
  expect(talker.done).toBe(true);
});

test("the first word of a sentence brings the sentence", () => {
  const talker = createTalker();
  talker.hear("Banks share data. Is it safe?\nYes, it is.", true);
  expect(drain(talker).filter(({ sentence }) => sentence).map(({ sentence }) => sentence)).toEqual(["Banks share data.", "Is it safe?", "Yes, it is."]);
});

test("he does not go on talking long after the answer is there", () => {
  const talker = createTalker();
  talker.hear(Array.from({ length: 300 }, (_, i) => `word${i}`).join(" "), true);
  expect(drain(talker)).toHaveLength(16);
});
