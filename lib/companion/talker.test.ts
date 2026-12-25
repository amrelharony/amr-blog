import { expect, test } from "vitest";
import { createTalker } from "./talker";

const drain = (talker: ReturnType<typeof createTalker>) => {
  const said = [];
  for (let next = talker.next(); next; next = talker.next()) said.push(next);
  return said;
};

test("he says the words of an answer, and is done after the last", () => {
  const talker = createTalker("Open  banking.\nIt lets others in");
  expect(talker.done).toBe(false);
  expect(drain(talker).map(({ word }) => word)).toEqual(["Open", "banking.", "It", "lets", "others", "in"]);
  expect(talker.done).toBe(true);
});

test("the first word of a sentence brings the sentence", () => {
  const said = drain(createTalker("Banks share data. Is it safe?\nYes, it is."));
  expect(said.filter(({ sentence }) => sentence).map(({ sentence }) => sentence)).toEqual(["Banks share data.", "Is it safe?", "Yes, it is."]);
});

test("he does not read a long answer to its end", () => {
  expect(drain(createTalker(Array.from({ length: 300 }, (_, i) => `word${i}`).join(" ")))).toHaveLength(48);
});
