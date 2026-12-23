import { expect, test } from "vitest";
import { createCircling, createClatter } from "./pointer";

test("only a pointer that keeps going round makes him dizzy", () => {
  const circling = createCircling();
  let at = 0, dizzy = 0;
  for (let i = 0; i < 24 * 4; i++) if (circling(300 + Math.cos(i / 24 * 2 * Math.PI) * 60, 300 + Math.sin(i / 24 * 2 * Math.PI) * 60, at += 16)) dizzy++;
  expect(dizzy).toBe(1);

  const straight = createCircling(), zigzag = createCircling(), slow = createCircling();
  for (let i = 0; i < 400; i++) {
    expect(straight(i * 12, 40, i * 16)).toBe(false);
    expect(zigzag(300 + (i % 2) * 80, 300 + i, i * 16)).toBe(false);
    expect(slow(300 + Math.cos(i) * 60, 300 + Math.sin(i) * 60, i * 400)).toBe(false);
  }
});

test("a few quick presses are normal, and many are noise", () => {
  const clatter = createClatter();
  expect([0, 150, 300, 450, 600, 750].some(clatter)).toBe(false);
  expect(clatter(900)).toBe(true);
  expect([4000, 6000, 8000, 10_000, 12_000, 14_000, 16_000].some(clatter)).toBe(false);
});
