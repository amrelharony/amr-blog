import { afterEach, expect, test, vi } from "vitest";
import { animateReply, createTalker } from "./talker";

afterEach(() => { vi.useRealTimers(); });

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

test.each([
  ["Start with one of these two.", "say-two"],
  ["Three.", "say-three"],
  ["Well done.", "say-clap"],
  ["Hi. Yes. See here.", "say-point"],
])("the whole reply %s is spoken, even if the gesture lasts longer than the words", (reply, cue) => {
  vi.useFakeTimers();
  const actor = { react: vi.fn(), speak: vi.fn(), speechReady: vi.fn((name: string) => name !== cue) };
  const finish = vi.fn();
  const stop = animateReply(createTalker(reply), () => actor, finish);
  vi.advanceTimersByTime(3500);
  expect(actor.react).toHaveBeenLastCalledWith(cue);
  const before = cue === "say-point" ? ["Hi.", "Yes."] : [];
  expect(actor.speak.mock.calls.flat()).toEqual(before);
  expect(finish).not.toHaveBeenCalled();
  actor.speechReady.mockReturnValue(true);
  vi.advanceTimersByTime(24);
  const words = reply.split(" ");
  expect(actor.speak.mock.calls.flat()).toEqual(words.slice(0, before.length + 1));
  vi.advanceTimersByTime((words.length - before.length - 1) * 210);
  expect(actor.speak.mock.calls.flat()).toEqual(words);
  expect(finish).not.toHaveBeenCalled();
  vi.advanceTimersByTime(210);
  expect(finish).toHaveBeenCalledTimes(1);
  stop();
});

test("remounting the speaker transfers the pending cue and cancelling silences him", () => {
  vi.useFakeTimers();
  const waiting = { react: vi.fn(), speak: vi.fn(), speechReady: () => false };
  const ready = { react: vi.fn(), speak: vi.fn(), speechReady: () => true };
  const finish = vi.fn();
  let actor = waiting;
  const stop = animateReply(createTalker("Two choices."), () => actor, finish);
  vi.advanceTimersByTime(1400);
  actor = ready;
  vi.advanceTimersByTime(24);
  expect(waiting.speak).not.toHaveBeenCalled();
  expect(ready.react).toHaveBeenCalledWith("say-two");
  expect(ready.speak).toHaveBeenCalledWith("Two");
  stop();
  vi.advanceTimersByTime(7000);
  expect(ready.speak.mock.calls).toEqual([["Two"], []]);
  expect(finish).not.toHaveBeenCalled();
});

test("a missing signal cannot stall a reply forever or delay each word", () => {
  vi.useFakeTimers();
  const waiting = { react: vi.fn(), speak: vi.fn(), speechReady: () => false };
  const finish = vi.fn();
  const stop = animateReply(createTalker("Two choices."), () => waiting, finish);
  vi.advanceTimersByTime(7000);
  expect(waiting.speak.mock.calls.flat()).toEqual(["Two", "choices."]);
  expect(finish).toHaveBeenCalledTimes(1);
  stop();
});

test("a previous version of the player keeps its original cadence", () => {
  vi.useFakeTimers();
  const actor = { react: vi.fn(), speak: vi.fn() };
  const stop = animateReply(createTalker("Both work."), () => actor, vi.fn());
  vi.advanceTimersByTime(840);
  expect(actor.speak.mock.calls).toEqual([["Both"]]);
  vi.advanceTimersByTime(210);
  expect(actor.speak.mock.calls).toEqual([["Both"], ["work."]]);
  stop();
});

test("a one-word answer survives a slow initial mount", () => {
  vi.useFakeTimers();
  const ready = { react: vi.fn(), speak: vi.fn() };
  const finish = vi.fn();
  let mounted = false;
  const stop = animateReply(createTalker("Three."), () => mounted ? ready : null, finish);
  vi.advanceTimersByTime(1800);
  expect(finish).not.toHaveBeenCalled();
  mounted = true;
  vi.advanceTimersByTime(24);
  expect(ready.react).toHaveBeenCalledWith("say-three");
  expect(ready.speak).toHaveBeenCalledWith("Three.");
  stop();
});
