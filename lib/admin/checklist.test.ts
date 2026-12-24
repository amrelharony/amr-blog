import { describe, expect, it } from "vitest";
import { checklist, pictureAt, wordCount, type CheckItem } from "./checklist";

const good = {
  title: "What open banking changes for small lenders", content: `## Start\n\n${"word ".repeat(400)}`, tldr: "It changes much.",
  excerpt: "Small lenders gain data they never had, and a deadline they did not ask for.", category: "Fintech", tags: ["Open banking", "Lending"], slug: "open-banking-small-lenders",
};
const of = (change: Partial<typeof good>, id: CheckItem["id"]) => checklist({ ...good, ...change }).find((i) => i.id === id)!;

describe("checklist", () => {
  it("has nothing to say against a finished article", () => {
    expect(checklist(good).filter((i) => !i.ok)).toEqual([]);
    expect(checklist(good).map((i) => i.id).sort()).toEqual(["category", "content", "excerpt", "headings", "slug", "summary", "tags", "title"]);
  });
  it("insists only on a title and a text", () => {
    const empty = checklist({ title: " ", content: "\n", excerpt: "", tldr: "", category: "", tags: [], slug: "" });
    expect(empty.filter((i) => i.must).map((i) => i.id)).toEqual(["title", "content"]);
    expect(empty.filter((i) => !i.ok).map((i) => i.id)).toEqual(["title", "content", "excerpt", "summary", "category", "tags", "slug"]);
  });
  it("advises on length without standing in the way", () => {
    expect(of({ title: "x".repeat(71) }, "title")).toMatchObject({ ok: false, must: false });
    expect(of({ title: "x".repeat(70) }, "title").ok).toBe(true);
    expect(of({ content: "word ".repeat(149) }, "content")).toMatchObject({ ok: false, must: false });
    expect(of({ content: "word ".repeat(150) }, "content").ok).toBe(true);
    expect(of({ content: "word" }, "content").says).toContain("1 word,");
  });
  it("asks for headings only in a long text, and does not take code for one", () => {
    expect(of({ content: "word ".repeat(300) }, "headings").ok).toBe(true);
    expect(of({ content: "word ".repeat(301) }, "headings").ok).toBe(false);
    expect(of({ content: `${"word ".repeat(301)}\n\n\`\`\`\n# no\n\`\`\`` }, "headings").ok).toBe(false);
  });
  it("measures the excerpt and the tags", () => {
    expect([59, 60, 200, 201].map((n) => of({ excerpt: "x".repeat(n) }, "excerpt").ok)).toEqual([false, true, true, false]);
    expect([0, 1, 2, 6, 7].map((n) => of({ tags: Array.from({ length: n }, (_, i) => `t${i}`) }, "tags").ok)).toEqual([false, false, true, true, false]);
    expect(of({ tags: ["AI", "ai ", ""] }, "tags").ok).toBe(false);
  });
  it("knows a good address", () => {
    expect(["a", "a-b-2", "", "A-b", "a_b", "-a", "a--b", "مرحبا", "x".repeat(81)].map((slug) => of({ slug }, "slug").ok)).toEqual([true, true, false, false, false, false, false, false, false]);
  });
  it("says something else for every state", () => {
    const states = [good, { ...good, title: "", content: "", excerpt: "", tldr: "", category: "", tags: [], slug: "" }, { ...good, title: "x".repeat(90), content: "short text", excerpt: "short", tags: ["a"], slug: "A" }, { ...good, excerpt: "x".repeat(300), tags: "abcdefgh".split(""), slug: "a--b" }];
    for (const id of ["title", "content", "excerpt", "tags", "slug"] as const) {
      const says = states.map((s) => of(s, id));
      expect(new Set(says.filter((i) => !i.ok).map((i) => i.says)).has(says[0].says)).toBe(false);
      for (const i of says) expect(i.says).toMatch(/^[A-Z\d].*\.$/);
    }
  });
});

describe("pictureAt", () => {
  it("finds a picture, and points it out", () => {
    const content = `## One\n\nBefore.\n\n![A chart](https://example.com/a.png)\n\n${"word ".repeat(200)}`;
    expect(content.slice(pictureAt(content))).toMatch(/^!\[A chart\]/);
    expect(of({ content }, "pictures")).toMatchObject({ ok: false, must: false });
    expect(pictureAt('<IMG src="a.png">')).toBe(0);
    expect(pictureAt("[![Buy](a.png)](https://example.com)")).toBe(1);
  });
  it("takes a link, code or a plain sign for none", () => {
    for (const md of ["", "[a](b)", "Wow! [a](b)", "`![a](b)`", "```\n![a](b)\n```", "~~~\n<img src=a>\n~~~", "Wow\\![a](b)", "What an image"]) expect(pictureAt(md)).toBe(-1);
    const after = "```\n![no](a)\n```\n`<img>` then ![yes](b)";
    expect(after.slice(pictureAt(after))).toBe("![yes](b)");
  });
});

describe("wordCount", () => {
  it("counts words, not signs or code", () => {
    expect(wordCount("## One two\n\n- three - *four*\n\n| a | b |\n| --- | --- |\n")).toBe(6);
    expect(wordCount("one\n```js\nlet a = 1;\n```\ntwo")).toBe(2);
    expect(wordCount("one\n```\nto the end")).toBe(1);
    expect(wordCount("مرحبا بالعالم")).toBe(2);
    expect(wordCount("")).toBe(0);
  });
});
