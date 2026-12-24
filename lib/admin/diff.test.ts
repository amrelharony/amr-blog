import { describe, expect, it } from "vitest";
import { amounts, diffText, folded, paragraphs, type Piece } from "./diff";

const side = (pieces: Piece[], kind: "added" | "removed") => pieces.filter((p) => p.kind === "same" || p.kind === kind).map((p) => p.text).join("");
/** Added words in +…+, removed ones in -…-. */
const show = (a: string, b: string) => diffText(a, b).map((p) => (p.kind === "same" ? p.text : p.kind === "added" ? `{+${p.text}+}` : `{-${p.text}-}`)).join("");

describe("diffText", () => {
  it("says nothing changed when nothing did", () => {
    expect(diffText("one\n\ntwo", "one\n\ntwo")).toEqual([{ kind: "same", text: "one\n\ntwo" }]);
    expect(diffText("", "")).toEqual([]);
    expect(diffText("a\r\nb", "a\nb")).toEqual([{ kind: "same", text: "a\nb" }]);
  });
  it("finds words inside a paragraph", () => {
    expect(show("The bank moved its data in May.", "The bank moved all its data in June.")).toBe("The bank moved {+all +}its data in {-May-}{+June+}.");
    expect(show("one two three four five six", "one two three six")).toBe("one two three {-four five -}six");
  });
  it("shows neighbouring changes as one", () => {
    expect(show("we will pay the old invoice today", "we will pay a new bill today")).toBe("we will pay {-the old invoice-}{+a new bill+} today");
  });
  it("leaves the spaces around a change alone", () => {
    expect(show("**bold** and more to read here", "bold, and less to read here")).toBe("{-**-}bold{-**-}{+,+} and {-more-}{+less+} to read here");
    expect(show("pay the old invoice today please now", "pay a bill today please now")).toBe("pay {-the old invoice-}{+a bill+} today please now");
  });
  it("shows whole paragraphs that come and go", () => {
    expect(show("a a a\n\nb b b\n\nc c c", "a a a\n\nc c c\n\nd d d")).toBe("a a a\n\n{-b b b\n\n-}c c c{+\n\nd d d+}");
    expect(show("", "new text")).toBe("{+new text+}");
    expect(show("old text", "")).toBe("{-old text-}");
  });
  it("does not mix a paragraph with the one that took its place", () => {
    expect(show("Cats sleep in the sun all day.", "Regulators asked for the new report.")).toBe("{-Cats sleep in the sun all day.-}{+Regulators asked for the new report.+}");
  });
  it("matches a changed paragraph with its own old text, not with a new one before it", () => {
    const was = "Intro stays.\n\nBanks share data through an open interface since 2018.", now = "Intro stays.\n\nA new thought stands here now.\n\nBanks share data through an open interface since 2019.";
    expect(show(was, now)).toBe("Intro stays.\n\n{+A new thought stands here now.\n\n+}Banks share data through an open interface since {-2018-}{+2019+}.");
  });
  it("reads other scripts and signs", () => {
    expect(show("مرحبا بالعالم الجديد", "مرحبا بالعالم القديم")).toBe("مرحبا بالعالم {-الجديد-}{+القديم+}");
    expect(show("**bold** text here", "bold text here")).toBe("{-**-}bold{-**-} text here");
  });

  let seed = 5;
  const random = (n: number) => { seed = (seed * 1664525 + 1013904223) % 4294967296; return Math.floor((seed / 4294967296) * n); };
  const some = (n: number, of = 40) => Array.from({ length: n }, () => `w${random(of)}${["", "", "", ",", ".", "\n", "\n\n"][random(7)]}`).join(" ");
  it("always holds both texts whole", () => {
    for (let i = 0; i < 400; i++) {
      const a = some(random(60)), words = a.split(" ");
      for (let k = random(6); k > 0; k--) words.splice(random(words.length + 1), random(4), ...some(random(4)).split(" "));
      const b = random(5) ? words.join(" ") : some(random(60)), pieces = diffText(a, b);
      expect(side(pieces, "removed")).toBe(a);
      expect(side(pieces, "added")).toBe(b);
      pieces.slice(1).forEach((p, n) => expect(p.kind).not.toBe(pieces[n].kind));
    }
  });
  it("is quick on 5,000 words, however much of them changed", () => {
    const long = (n: number) => Array.from({ length: n }, (_, i) => `word${random(900)}${i % 60 === 59 ? ".\n\n" : ""}`).join(" ");
    const text = long(5000), edited = text.split(" ").map((w, i) => (i % 25 ? w : `new${i}`)).join(" ");
    for (const [a, b] of [[text, edited], [text, long(5000)], [text.replace(/\n/g, ""), edited.replace(/\n/g, "")], [text.replace(/\n/g, ""), long(5000).replace(/\n/g, "")], [text.replace(/ /g, "\n"), long(5000).replace(/ /g, "\n")]]) {
      const started = performance.now(), pieces = diffText(a, b);
      expect(performance.now() - started).toBeLessThan(900);
      expect(side(pieces, "added")).toBe(b);
    }
  });
});

describe("for showing it", () => {
  const text = (n: number) => Array.from({ length: n }, (_, i) => `Paragraph number ${i}.`);
  it("sorts pieces into paragraphs without the blank lines", () => {
    expect(paragraphs(diffText("a b c\n\nd", "a x c\n\nd"))).toEqual([
      [{ kind: "same", text: "a " }, { kind: "removed", text: "b" }, { kind: "added", text: "x" }, { kind: "same", text: " c" }],
      [{ kind: "same", text: "d" }],
    ]);
  });
  it("folds what did not change and keeps a neighbour", () => {
    const a = text(20), b = [...a];
    b[10] = "Paragraph number ten.";
    const shape = folded(paragraphs(diffText(a.join("\n\n"), b.join("\n\n")))).map((f) => ("fold" in f ? f.fold.length : "p"));
    expect(shape).toEqual([9, "p", "p", "p", 8]);
  });
  it("leaves short stretches open and folds a text without changes whole", () => {
    const a = text(5), b = [...a, "End."];
    expect(folded(paragraphs(diffText(a.slice(0, 3).join("\n"), [...b.slice(0, 3), "End."].join("\n")))).every((f) => "show" in f)).toBe(true);
    expect(folded(paragraphs(diffText(a.join("\n"), a.join("\n"))))).toHaveLength(1);
    expect(folded([])).toEqual([]);
  });
  it("counts words", () => {
    expect(amounts(diffText("one two, three", "one four five, three"))).toEqual({ added: 2, removed: 1 });
  });
});
