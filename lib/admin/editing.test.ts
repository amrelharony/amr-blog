import { describe, expect, it } from "vitest";
import { renderArticleHtml } from "@/lib/markdown/parse";
import { applyEdit, footnote, headings, insertBlock, linePrefix, link, numbered, onEnter, onTab, tidyTags, wrap, type Edit } from "./editing";

/** Texts are written with the selection in them: "a «word» here", or "a ‸word" for a cursor. */
function at(marked: string): [string, number, number] {
  const cursor = marked.indexOf("‸");
  if (cursor >= 0) return [marked.replace("‸", ""), cursor, cursor];
  const start = marked.indexOf("«"), end = marked.indexOf("»") - 1;
  return [marked.replace(/[«»]/g, ""), start, end];
}
function show(value: string, e: Edit | null): string | null {
  if (!e) return null;
  const after = applyEdit(value, e), [a, b] = e.select;
  expect(a).toBeGreaterThanOrEqual(0);
  expect(b).toBeLessThanOrEqual(after.length);
  return a === b ? `${after.slice(0, a)}‸${after.slice(a)}` : `${after.slice(0, a)}«${after.slice(a, b)}»${after.slice(b)}`;
}
const doing = <A extends unknown[]>(fn: (v: string, s: number, e: number, ...rest: A) => Edit | null) => (marked: string, ...rest: A) => {
  const [v, s, e] = at(marked);
  return show(v, fn(v, s, e, ...rest));
};
const bold = (t: string) => doing(wrap)(t, "**");
const italic = (t: string) => doing(wrap)(t, "*");
const prefix = doing(linePrefix), number = doing(numbered), enter = doing(onEnter), block = doing(insertBlock), linked = doing(link);
const tab = (t: string) => doing(onTab)(t, false), back = (t: string) => doing(onTab)(t, true);

describe("wrap", () => {
  it("puts marks on and takes them off again", () => {
    expect(bold("a «word» here")).toBe("a **«word»** here");
    expect(bold("a **«word»** here")).toBe("a «word» here");
    expect(bold("a «**word**» here")).toBe("a «word» here");
    expect(bold("a *«*word*»* here")).toBe("a «word» here");
  });
  it("keeps spaces at the edges out of the marks, as a double click on Windows takes one along", () => {
    expect(bold("a «word »here")).toBe("a **«word»** here");
    expect(bold("a« word »here")).toBe("a **«word»** here");
    expect(bold("a **«word»** here")).toBe("a «word» here");
  });
  it("tells bold from italic in the same signs", () => {
    expect(italic("**«word»**")).toBe("***«word»***");
    expect(bold("*«word»*")).toBe("***«word»***");
    expect(bold("***«word»***")).toBe("*«word»*");
    expect(italic("***«word»***")).toBe("**«word»**");
    expect(italic("«***word***»")).toBe("**«word»**");
    expect(bold("«*word*»")).toBe("***«word»***");
  });
  it("handles bold right beside italic", () => {
    expect(bold("**«bold»***italic*")).toBe("«bold»*italic*");
    expect(italic("**bold***«italic»*")).toBe("**bold**«italic»");
    expect(bold("**bold** *«italic»*")).toBe("**bold** ***«italic»***");
    expect(italic("**«bold»** *italic*")).toBe("***«bold»*** *italic*");
    expect(bold("**a** «b» **c**")).toBe("**a** **«b»** **c**");
  });
  it("makes a mixed stretch one", () => {
    expect(bold("«one **two** three»")).toBe("**«one two three»**");
    expect(bold("«**one** two **three**»")).toBe("**«one two three»**");
    expect(bold("«one *two* three»")).toBe("**«one *two* three»**");
    expect(italic("«one **two** three»")).toBe("*«one **two** three»*");
    expect(italic("*«one **two** three»*")).toBe("«one **two** three»");
  });
  it("takes a part out of a longer bold stretch", () => {
    expect(bold("**one «two» three**")).toBe("**one** «two» **three**");
    expect(bold("**«one» two**")).toBe("«one» **two**");
    expect(bold("**one «two»**")).toBe("**one** «two»");
  });
  it("works on the word the cursor is in and leaves the cursor there", () => {
    expect(bold("a wo‸rd here")).toBe("a **wo‸rd** here");
    expect(bold("a **wo‸rd** here")).toBe("a wo‸rd here");
    expect(bold("مرحبا بال‸عالم")).toBe("مرحبا **بال‸عالم**");
  });
  it("leaves a place to type when there is no word", () => {
    expect(bold("a ‸")).toBe("a **‸**");
    expect(bold("a **‸**")).toBe("a ‸");
    expect(doing(wrap)("a ‸", "**", "**", "bold text")).toBe("a **«bold text»**");
    expect(italic("**‸**")).not.toBe("**‸**");
  });
  it("marks several lines one by one, leaving what they start with", () => {
    expect(bold("«one\n\ntwo»")).toBe("**«one**\n\n**two»**");
    expect(bold("**«one**\n\n**two»**")).toBe("«one\n\ntwo»");
    expect(bold("«- one\n- two\n»three")).toBe("- **«one**\n- **two»**\nthree");
    expect(bold("«## Heading»")).toBe("## **«Heading»**");
    expect(bold("«> 1. quoted»")).toBe("> 1. **«quoted»**");
    expect(bold("«- [ ] task»")).toBe("- [ ] **«task»**");
    expect(bold("«**one**\ntwo»")).toBe("**«one**\n**two»**");
    expect(bold("«one\r\ntwo»\r\n")).toBe("**«one**\r\n**two»**\r\n");
  });
  it("does not take free or escaped signs for marks", () => {
    expect(italic("2 * 3 is «six» * 1")).toBe("2 * 3 is *«six»* * 1");
    expect(italic("\\*a «b»")).toBe("\\*a *«b»*");
    expect(bold("* «item»")).toBe("* **«item»**");
  });
  it("takes off italic that was written with the other sign", () => {
    expect(italic("**_«one»_ two**")).toBe("**«one» two**");
    expect(italic("**«_one_» two**")).toBe("**«one» two**");
    expect(italic("a «snake_case» b")).toBe("a *«snake_case»* b");
  });
  it("does other marks too", () => {
    expect(doing(wrap)("a «b» c", "`")).toBe("a `«b»` c");
    expect(doing(wrap)("a `«b»` c", "`")).toBe("a «b» c");
    expect(doing(wrap)("a «b» c", "~~")).toBe("a ~~«b»~~ c");
    expect(doing(wrap)("a ~~«b»~~ c", "~~")).toBe("a «b» c");
    expect(doing(wrap)("a «b» c", "(", ")")).toBe("a («b») c");
    expect(doing(wrap)("a («b») c", "(", ")")).toBe("a «b» c");
    expect(doing(wrap)("a «(b)» c", "(", ")")).toBe("a «b» c");
  });
  it("changes nothing in a selection of blanks and marks only", () => {
    expect(bold("a\n«\n\n»b")).toMatch(/^a\n/);
    expect(applyEdit("- ", wrap("- ", 0, 2, "**"))).toBe("- ");
  });
  it("gives bold that the site shows as bold", () => {
    for (const t of ["a «word »here", "«one\n\ntwo»", "«- one\n- two»", "**one «two» three**", "«**one** two»"]) {
      const [v, s, e] = at(t);
      expect(renderArticleHtml(applyEdit(v, wrap(v, s, e, "**")))).not.toContain("**");
    }
  });
});

describe("linePrefix", () => {
  it("makes, changes and removes headings", () => {
    expect(prefix("one\ntw‸o\nthree", "## ")).toBe("one\n## tw‸o\nthree");
    expect(prefix("## tw‸o", "## ")).toBe("tw‸o");
    expect(prefix("## tw‸o", "### ")).toBe("### tw‸o");
    expect(prefix("- tw‸o", "## ")).toBe("## tw‸o");
    expect(prefix("‸", "## ")).toBe("## ‸");
    expect(prefix("‸two", "## ")).toBe("## ‸two");
  });
  it("does every selected line, but not one the selection only reaches the start of", () => {
    expect(prefix("«one\ntwo\n»three", "- ")).toBe("- «one\n- two\n»three".replace("- «", "- «"));
    expect(prefix("«one\n\ntwo»", "- ")).toBe("- «one\n\n- two»");
    expect(prefix("«- one\n- two»", "- ")).toBe("«one\ntwo»");
    expect(prefix("«- one\ntwo»", "- ")).toBe("«- one\n- two»".replace("«- ", "«- "));
  });
  it("turns one kind of list into another and keeps the nesting", () => {
    expect(prefix("«1. one\n   1. two»", "- ")).toContain("- one\n   - two");
    expect(prefix("- on‸e", "- [ ] ")).toBe("- [ ] on‸e");
    expect(prefix("- [ ] on‸e", "- [ ] ")).toBe("on‸e");
    expect(prefix("- [x] on‸e", "- ")).toBe("- on‸e");
    expect(prefix("* on‸e", "- ")).toBe("on‸e");
    expect(prefix("«- [x] one\ntwo»", "- [ ] ")).toContain("- [x] one\n- [ ] two");
  });
  it("quotes whole paragraphs with the blank lines between them", () => {
    expect(applyEdit("a\n\nb", linePrefix("a\n\nb", 0, 4, "> "))).toBe("> a\n>\n> b");
    expect(applyEdit("> a\n>\n> b", linePrefix("> a\n>\n> b", 0, 9, "> "))).toBe("a\n\nb");
    expect(prefix("> - on‸e", "- ")).toBe("> on‸e");
    expect(prefix("> on‸e", "- ")).toBe("> - on‸e");
  });
  it("keeps Windows line ends", () => {
    expect(prefix("«one\r\ntwo»\r\nthree", "- ")).toBe("- «one\r\n- two»\r\nthree");
    expect(applyEdit("a\r\n\r\nb", linePrefix("a\r\n\r\nb", 0, 6, "> "))).toBe("> a\r\n>\r\n> b");
  });
  it("works on a text that starts with an empty line", () => {
    expect(prefix("‸\none", "- ")).toBe("- ‸\none");
    expect(prefix("\non‸e", "- ")).toBe("\n- on‸e");
  });
  it("leaves a dividing line in one piece", () => {
    expect(prefix("- - ‸-", "## ")).toBe("## - - ‸-");
  });
});

describe("numbered", () => {
  it("numbers, goes on from the list above and takes numbers off", () => {
    expect(number("«one\ntwo\n»three")).toBe("1. «one\n2. two\n»three");
    expect(number("1. one\ntw‸o")).toBe("1. one\n2. tw‸o");
    expect(number("«1. one\n2. two»")).toBe("«one\ntwo»");
    expect(number("«- one\n- two»")).toContain("1. one\n2. two");
    expect(number("«one\n\ntwo»")).toBe("1. «one\n\n2. two»");
  });
  it("counts each level for itself", () => {
    const v = "- a\n  - b\n  - c\n- d";
    expect(applyEdit(v, numbered(v, 0, v.length))).toBe("1. a\n  1. b\n  2. c\n2. d");
  });
});

describe("insertBlock", () => {
  it("stands on its own lines with one blank line around", () => {
    expect(block("one‸\ntwo", "---")).toBe("one\n\n---\n\n‸two");
    expect(block("one\n\n‸\n\ntwo", "---")).toBe("one\n\n---\n\n‸two");
    expect(block("‸", "---")).toBe("---\n\n‸");
    expect(block("‸two", "---")).toBe("---\n\n‸two");
    expect(block("one‸", "---")).toBe("one\n\n---\n\n‸");
  });
  it("does not cut the line the cursor is in", () => {
    expect(block("one two‸ three\nfour", "---")).toBe("one two three\n\n---\n\n‸four");
  });
  it("takes the place of a selection and selects inside the block", () => {
    expect(block("one «two» three", "> two", 2, 5)).toBe("one\n\n> «two»\n\nthree");
    expect(block("a\r\n‸", "x\ny", 2, 3)).toBe("a\r\n\r\nx\r\n«y»\r\n\r\n");
  });
  it("keeps the space in front of an indented line that follows", () => {
    expect(block("a\n‸\n    code", "---")).toBe("a\n\n---\n\n‸    code");
  });
});

describe("link", () => {
  it("wraps words and waits for the address", () => {
    expect(linked("see «this» now")).toBe("see [this](«https://») now");
    expect(linked("see «this »now")).toBe("see [this](«https://») now");
    expect(linked("see th‸is now")).toBe("see [this](«https://») now");
    expect(linked("see ‸")).toBe("see [«link text»](https://)");
  });
  it("takes an address that is given", () => {
    expect(linked("see «this» now", "https://a.com/x")).toBe("see [this](https://a.com/x)‸ now");
    expect(linked("«x»", "a.com")).toBe("[x](https://a.com)‸");
    expect(linked("«x»", "me@a.com")).toBe("[x](mailto:me@a.com)‸");
    expect(linked("«x»", "/p/y")).toBe("[x](/p/y)‸");
    expect(linked("«x»", "https://a.com/a b_(c)")).toBe("[x](https://a.com/a%20b_(c))‸");
    expect(linked("«x»", "https://a.com/(")).toBe("[x](https://a.com/%28)‸");
  });
  it("asks for the words when an address is selected", () => {
    expect(linked("«https://a.com»")).toBe("[«link text»](https://a.com)");
  });
  it("changes the address of a link that is there", () => {
    expect(linked("a [th‸is](https://a.com) b")).toBe("a [this](«https://a.com») b");
    expect(linked("a «[this](https://a.com)» b", "https://b.com")).toBe("a [this](https://b.com)‸ b");
    expect(linked("[a](https://x_(y)) [b‸b](z)")).toBe("[a](https://x_(y)) [bb](«z»)");
  });
  it("keeps brackets in the words from breaking it", () => {
    expect(linked("«a] b»", "https://a.com")).toBe("[a\\] b](https://a.com)‸");
    expect(linked("«[1] b»", "https://a.com")).toBe("[[1] b](https://a.com)‸");
  });
});

describe("footnote", () => {
  const note = (t: string) => { const [v, s] = at(t); return show(v, footnote(v, s)); };
  it("takes the next free number and puts the note at the end", () => {
    expect(note("One‸ two.\n")).toBe("One[^1] two.\n\n[^1]: ‸");
    expect(note("A[^1] B‸ C\n\n[^1]: first")).toBe("A[^1] B[^2] C\n\n[^1]: first\n\n[^2]: ‸");
    expect(note("A[^2] B‸\n\n[^2]: x")).toBe("A[^2] B[^1]\n\n[^2]: x\n\n[^1]: ‸");
  });
  it("does not cut a word", () => {
    expect(note("On‸e two")).toBe("One[^1] two\n\n[^1]: ‸");
  });
  it("gives notes the site reads one by one", () => {
    let v = "One two";
    for (const word of ["first note", "second note"]) {
      const e = footnote(v, 3);
      v = applyEdit(v, e) + word;
    }
    expect(renderArticleHtml(v).match(/lb-footnote-item/g)).toHaveLength(2);
  });
});

describe("onEnter", () => {
  it("is a normal Enter outside lists and quotes", () => {
    for (const t of ["on‸e", "‸- one", "-‸ one", "---‸", "* * *‸", "```\n- a‸\n```", "-a‸"]) expect(enter(t)).toBeNull();
  });
  it("carries lists and quotes on", () => {
    expect(enter("- one‸")).toBe("- one\n- ‸");
    expect(enter("  * one‸\nx")).toBe("  * one\n  * ‸\nx");
    expect(enter("> one‸")).toBe("> one\n> ‸");
    expect(enter("> - one‸")).toBe("> - one\n> - ‸");
    expect(enter("- [x] one‸")).toBe("- [x] one\n- [ ] ‸");
    expect(enter("- one‸ two")).toBe("- one\n- ‸two");
    expect(enter("- one «two» three")).toBe("- one \n- ‸three");
    expect(enter("- one‸\r\nx")).toBe("- one\r\n- ‸\r\nx");
  });
  it("counts on, and moves the numbers below up by one", () => {
    expect(enter("1. one‸")).toBe("1. one\n2. ‸");
    expect(enter("9) one‸")).toBe("9) one\n10) ‸");
    expect(enter("1. a‸\n2. b\n3. c")).toBe("1. a\n2. ‸\n3. b\n4. c");
    expect(enter("1. a‸b\n2. b\n   - x\n\n3. c\n\nend\n\n4. d")).toBe("1. a\n2. ‸b\n3. b\n   - x\n\n4. c\n\nend\n\n4. d");
    expect(enter("1. a\n   1. b‸\n2. c")).toBe("1. a\n   1. b\n   2. ‸\n2. c");
    expect(enter("1. a‸\r\n2. b\r\n")).toBe("1. a\r\n2. ‸\r\n3. b\r\n");
  });
  it("ends on an empty item", () => {
    expect(enter("- one\n- ‸")).toBe("- one\n‸");
    expect(enter("1. one\n2. ‸\nx")).toBe("1. one\n‸\nx");
    expect(enter("- [ ] ‸")).toBe("‸");
    expect(enter("> one\n> ‸")).toBe("> one\n‸");
    expect(enter("> - ‸")).toBe("> ‸");
    expect(enter("- one\n  - ‸")).toBe("- one\n- ‸");
    expect(enter("1. one\n   - ‸\n2. two")).toBe("1. one\n- ‸\n2. two");
  });
});

describe("onTab", () => {
  it("leaves Tab alone outside lists", () => {
    for (const t of ["on‸e", "‸", "> on‸e", "«one\n- two»", "```\n- a‸\n```"]) expect(tab(t)).toBeNull();
  });
  it("puts an item under the one above, as deep as that needs", () => {
    expect(tab("- a\n- b‸")).toBe("- a\n  - b‸");
    expect(tab("1. a\n2. b‸\n3. c")).toBe("1. a\n   1. b‸\n2. c");
    expect(tab("10. a\n11. b‸")).toBe("10. a\n    1. b‸");
    expect(tab("> - a\n> - b‸")).toBe("> - a\n>   - b‸");
    expect(tab("- a\n\n- b‸")).toBe("- a\n\n  - b‸");
  });
  it("does nothing where there is nothing to go under", () => {
    expect(tab("- a‸")).toBe("- a‸");
    expect(tab("- a\n  - b‸")).toBe("- a\n  - b‸");
    expect(back("- a‸")).toBe("- a‸");
  });
  it("brings an item back out and counts again", () => {
    expect(back("- a\n  - b‸")).toBe("- a\n- b‸");
    expect(back("1. a\n   1. b‸\n   2. c\n2. d")).toBe("1. a\n2. b‸\n   1. c\n3. d");
    expect(back("- a\n  - b\n    - c‸")).toBe("- a\n  - b\n  - c‸");
    expect(back("    - a‸")).toBe("- a‸");
  });
  it("takes what hangs below along", () => {
    expect(tab("- a\n- b‸\n  - c\n- d")).toBe("- a\n  - b‸\n    - c\n- d");
    expect(back("- a\n  - b‸\n    - c\n- d")).toBe("- a\n- b‸\n  - c\n- d");
  });
  it("moves several at once", () => {
    expect(tab("- a\n- «b\n- c\n»- d")).toBe("- a\n  - «b\n  - c\n»- d");
    expect(back("- a\n  - «b\n  - c»\n- d")).toBe("- a\n- «b\n- c»\n- d");
  });
  it("makes lists the site shows nested", () => {
    const v = "1. a\n2. b\n3. c", html = renderArticleHtml(applyEdit(v, onTab(v, 6, 6, false)!));
    expect(html.replace(/\s/g, "")).toContain("<li>a<ol><li>b</li></ol></li><li>c</li>");
  });
});

describe("headings", () => {
  it("lists them in plain words with their places", () => {
    const v = "# One\n\ntext\n## **Two** and [three](https://a.com) ##\n   ### Four `x`\n#five\n####### six\n## \n";
    expect(headings(v)).toEqual([
      { level: 1, text: "One", at: 0 },
      { level: 2, text: "Two and three", at: v.indexOf("## **") },
      { level: 3, text: "Four x", at: v.indexOf("   ###") },
    ]);
  });
  it("does not read code", () => {
    expect(headings("```sh\n# not\n```\n## yes\n~~~\n## no\n```\n## no\n~~~\n## also").map((h) => h.text)).toEqual(["yes", "also"]);
    expect(headings("````\n```\n# no\n````\n# yes").map((h) => h.text)).toEqual(["yes"]);
    expect(headings("```\n# open to the end")).toEqual([]);
  });
  it("knows underlined headings and dividing lines apart", () => {
    expect(headings("Title\n===\n\ntext\n\n---\n\nPart\n---\n\n- item\n---\n").map((h) => [h.level, h.text])).toEqual([[1, "Title"], [2, "Part"]]);
  });
  it("reads Windows line ends", () => {
    expect(headings("## A\r\ntext\r\n## B\r\n")).toEqual([{ level: 2, text: "A", at: 0 }, { level: 2, text: "B", at: 12 }]);
  });
  it("is quick on long and hostile texts", () => {
    const started = performance.now();
    headings("## " + "*".repeat(20_000));
    headings("[".repeat(20_000) + "\n---");
    headings("word ".repeat(100_000));
    expect(performance.now() - started).toBeLessThan(1500);
  });
});

describe("tidyTags", () => {
  it("trims and drops blanks and repeats", () => {
    expect(tidyTags([" Fintech ", "", "fintech", "AI", "  ", "Open  Banking", "open banking", "ai"])).toEqual(["Fintech", "AI", "Open Banking"]);
  });
});
