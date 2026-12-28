import { expect, test } from "vitest";
import { createTurns, PAUSE } from "./errands";

const clock = () => {
  let at = 1_000_000;
  return { turns: createTurns(() => at), wait: (seconds: number) => { at += seconds * 1000; } };
};

test("what the visitor asked for comes at once, and again after a while", () => {
  const { turns, wait } = clock();
  expect(turns.free("stamp", 30, true)).toBe(true);
  turns.took("stamp", true);
  expect(turns.free("stamp", 30, true)).toBe(false);
  expect(turns.free("letter", 30, true)).toBe(true);
  wait(30);
  expect(turns.free("stamp", 30, true)).toBe(true);
});

test("between two errands that nobody asked for there is a pause, whatever they are", () => {
  const { turns, wait } = clock();
  turns.took("polish");
  expect(turns.free("rope")).toBe(false);
  expect(turns.free("stomp", 0, true)).toBe(true);
  wait(PAUSE);
  expect(turns.free("rope")).toBe(true);
  expect(turns.free("polish", 60)).toBe(false);
  // An answer does not hold up the next surprise.
  turns.took("stomp", true);
  expect(turns.free("rope")).toBe(true);
});

test("some things happen once", () => {
  const { turns, wait } = clock();
  turns.took("land");
  wait(100_000);
  expect(turns.free("land", Infinity)).toBe(false);
  expect(turns.since("land")).toBe(100_000);
  expect(turns.since("door")).toBe(Infinity);
});

test("two answers to the same thing take turns, and only when one of them was given", () => {
  const { turns } = clock(), both = ["stomp", "haul"] as const;
  expect([turns.turn("more", both), turns.turn("more", both)]).toEqual(["stomp", "stomp"]);
  turns.move("more");
  expect(turns.turn("more", both)).toBe("haul");
  turns.move("more");
  expect(turns.turn("more", both)).toBe("stomp");
});
