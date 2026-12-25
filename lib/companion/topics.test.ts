import { expect, test } from "vitest";
import * as glossary from "@/lib/reader/terms";
import { reviewScenario } from "@/lib/review-capacity";
import { ANSWER_IDS, answerTo, articleChoices, mentions, named, NEEDS_GLOSSARY, siteChoices, spokenOf, type Answer, type Choice, type Page, type Topic } from "./topics";

const page: Page = {
  excerpt: "Banks can share data.",
  points: ["Consent comes first.", "An API carries the data."],
  terms: ["kyc", "api"],
  next: [{ slug: "next", title: "The next one" }],
};
const empty: Page = { excerpt: "", points: [], terms: [], next: [] };
const reply = (topic: Topic, on = page) => answerTo(topic, on, NEEDS_GLOSSARY(topic) ? glossary : null, true);
const labels = (choices: Choice[] = []) => choices.map(({ label }) => label);

test("every button leads to an answer, however far someone goes", () => {
  const open: Topic[] = [...articleChoices(page), ...siteChoices(true)].flatMap((choice) => "topic" in choice ? choice.topic : []);
  const seen = new Set<string>(), answers: Answer[] = [];
  for (let topic = open.pop(); topic; topic = open.pop()) {
    const key = JSON.stringify(topic);
    if (seen.has(key)) continue;
    seen.add(key);
    const answer = reply(topic);
    expect(answer, key).toBeTruthy();
    answers.push(answer!);
    expect(answer!.then?.length, key).toBeGreaterThan(0);
    expect(new Set(labels(answer!.then)).size, key).toBe(answer!.then!.length);
    open.push(...answer!.then!.flatMap((choice) => "topic" in choice ? choice.topic : []));
  }
  // All of the glossary can be reached, and all that is written about Amr.
  for (const { id } of glossary.TERMS) expect(seen).toContain(JSON.stringify({ on: "term", id }));
  for (const id of ANSWER_IDS) if (id !== "review") expect(seen).toContain(JSON.stringify({ on: "answer", id }));
  for (const answer of answers) {
    expect(answer.asked && answer.says).toBeTruthy();
    for (const { href } of answer.links ?? []) expect(href).toMatch(/^(https:\/\/|\/)/);
  }
});

test("an article offers only what it has", () => {
  expect(labels(articleChoices(page))).toEqual(["What’s this article about?", "What are the key points?", "Walk me through it", "Which terms does it use?", "What should I read next?", "Ask about something else"]);
  expect(labels(articleChoices(empty))).toEqual(["Walk me through it", "Ask about something else"]);
  for (const what of ["about", "points", "terms", "next"] as const) expect(reply({ on: "article", what }, empty)).toBeNull();
  expect(labels(siteChoices(false))).not.toContain("Pick an article for me");
});

test("a part of an article is explained by its terms", () => {
  const part = reply({ on: "part", text: "Without KYC there is no AML, and no one opens an account." })!;
  expect(part.facts?.map(({ name }) => name)).toEqual(["KYC", "AML"]);
  expect(labels(part.then)).toEqual(["More on KYC", "More on AML", "Something else"]);
  expect(reply({ on: "part", text: "Nothing to explain here." })).toBeNull();
});

test("a topic of the site that is a term is explained, and any other leads to its articles", () => {
  const known = reply({ on: "subject", name: "Open Banking" })!, other = reply({ on: "subject", name: "Leadership" })!;
  expect(known.facts).toHaveLength(1);
  expect(other).toMatchObject({ asked: "What should I know about Leadership?", about: "Leadership", links: [{ href: "/tag/Leadership" }] });
  expect(other.facts).toBeUndefined();
});

test("the review times are those of the calculator they lead to", () => {
  const { says } = reply({ on: "answer", id: "review" })!;
  const [few, many] = [reviewScenario(25), reviewScenario(50)];
  expect(says).toContain(`${few.average} minutes a case`);
  expect(says).toContain(`${few.capacity} cases`);
  expect(says).toContain(`${many.average} minutes, and they are enough for ${many.capacity}.`);
});

test("he says all of an answer that he can", () => {
  expect(named(["KYC", "AML", "API", "BNPL"])).toBe("“KYC”, “AML” and “API”");
  expect(spokenOf(reply({ on: "article", what: "points" })!)).toBe("It comes down to these.\nConsent comes first.\nAn API carries the data.");
});

test("an article is named for a term only if it has the term in it", () => {
  const found = (title: string, about: string, rest = {}) => mentions({ title, excerpt: "", snippet: "", tags: [], ...rest }, about, glossary);
  expect(found("Huawei's comeback defying sanctions", "DeFi")).toBe(false);
  expect(found("CPU cooling: air vs. liquid", "Liquidity")).toBe(false);
  expect(found("A swift change", "SWIFT")).toBe(false);
  expect(found("SWIFT vs. blockchain", "SWIFT")).toBe(true);
  expect(found("The rise of neobanks", "Neobank")).toBe(true);
  expect(found("Graphics", "API", { tags: ["api"] })).toBe(true);
  expect(found("Why teams stall", "leadership", { tags: ["leadership"] })).toBe(true);
});
