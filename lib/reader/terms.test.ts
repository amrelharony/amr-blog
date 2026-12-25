import { expect, test } from "vitest";
import { TERMS, termsIn } from "./terms";

const names = (text: string, typed?: boolean) => termsIn(text, typed).map(({ name }) => name);

test("finds the terms of a text once each, in their order", () => {
  expect(names("AML follows KYC, and KYC comes first.")).toEqual(["AML", "KYC"]);
  expect(names("")).toEqual([]);
});

test("an acronym counts in capitals only, unless someone typed it into the search", () => {
  expect(names("the api of a bank")).toEqual([]);
  expect(names("api", true)).toEqual(["API"]);
});

test("every term is found by its own name", () => {
  expect(new Set(TERMS.map(({ id }) => id)).size).toBe(TERMS.length);
  for (const { id, name } of TERMS) expect(termsIn(name, true).map((term) => term.id), name).toContain(id);
});
