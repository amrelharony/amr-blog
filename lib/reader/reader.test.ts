import { describe, expect, it } from "vitest";
import { renderArticleHtml } from "@/lib/markdown/parse";
import { illustrate } from "@/lib/illustrate";
import { outline } from "./outline";
import { blockAt, readShare, worthResuming } from "./progress";
import { rankVoices, sentences, wordAt } from "./narration";
import { clip, locate, passageUrl, passagesMarkdown } from "./passages";
import { PREFS_SCRIPT, parsePrefs, prefVariables } from "./prefs";

describe("outline", () => {
  it("lists sections without their signs and gives each an id", () => {
    const { html, items } = outline(renderArticleHtml("## Leading Foundries: TSMC & Samsung 🏢📈\n\ntext\n\n### A 🇪🇺 script\n\n## Setup\n\n## Setup"));
    expect(items).toEqual([
      { id: "leading-foundries-tsmc-samsung", text: "Leading Foundries: TSMC & Samsung", depth: 2 },
      { id: "a-script", text: "A script", depth: 3 },
      { id: "setup", text: "Setup", depth: 2 },
      { id: "setup-2", text: "Setup", depth: 2 },
    ]);
    expect(html).toContain('<h2 id="setup-2">Setup</h2>');
    // The article itself keeps the author's signs.
    expect(html).toContain("🏢📈</h2>");
  });
  it("keeps headings that are only signs out of the list, but in the text", () => {
    const { html, items } = outline(renderArticleHtml("## 🚀\n\ntext"));
    expect(items).toEqual([]);
    expect(html).toContain('id="section"');
  });
  it("leaves headings that lib/illustrate.ts still recognises", () => {
    const words = "The bank moved money through payment rails. ".repeat(8);
    const html = outline(renderArticleHtml(`${words}\n\n## Credit cards and payment\n\n${words}`)).html;
    expect(illustrate(html, "any-slug")).toMatch(/fb-vignette[^>]*><\/div><h2 id="credit-cards-and-payment">/);
  });
});

describe("progress", () => {
  it("runs from the first line to the last, not to the foot of the page", () => {
    expect(readShare(900, 3000, 1000)).toBe(0);
    expect(readShare(600, 3000, 1000)).toBe(0);
    expect(readShare(-2150, 3000, 1000)).toBe(1);
    expect(readShare(-5000, 3000, 1000)).toBe(1);
    expect(readShare(-775, 3000, 1000)).toBeCloseTo(0.5);
  });
  it("copes with text shorter than the screen", () => {
    expect(readShare(800, 100, 1000)).toBe(0);
    expect(readShare(700, 100, 1000)).toBe(1);
    expect(readShare(0, 0, 1000)).toBe(0);
  });
  it("finds the block on the reading line", () => {
    expect(blockAt([10, 20, 30], 5)).toBe(-1);
    expect(blockAt([10, 20, 30], 20)).toBe(1);
    expect(blockAt([10, 20, 30], 99)).toBe(2);
    expect(blockAt([], 99)).toBe(-1);
  });
  it("offers to resume only in the middle of an unfinished article", () => {
    expect(worthResuming({ at: 5 }, 20)).toBe(true);
    expect(worthResuming({ at: 1 }, 20)).toBe(false);
    expect(worthResuming({ at: 19 }, 20)).toBe(false);
    expect(worthResuming({ at: 5, completed: true }, 20)).toBe(false);
    // Entries from before places were stored.
    expect(worthResuming({ progress: 50 }, 20)).toBe(false);
    expect(worthResuming(undefined, 20)).toBe(false);
  });
});

describe("narration", () => {
  it("splits into sentences whose words stay where they are written", () => {
    const text = "It holds 1.5 million. 🚀 What next? #Fintech #AI";
    const list = sentences(text);
    expect(list.map((s) => text.slice(s.start, s.end))).toEqual(["It holds 1.5 million.", "What next?"]);
    for (const s of list) expect(s.spoken).toHaveLength(s.end - s.start);
  });
  it("is silent about signs and links in the middle of a sentence", () => {
    const [only] = sentences("We 🤝 agree, see https://example.com/a?b=c now.");
    expect(only.spoken.replace(/\s+/g, " ")).toBe("We agree, see now.");
  });
  it("leaves out a sentence that only leads to a link", () => {
    expect(sentences("It works. For more, follow me on: https://example.com/").map((s) => s.spoken)).toEqual(["It works."]);
    expect(sentences("Three things matter:").map((s) => s.spoken)).toEqual(["Three things matter:"]);
  });
  it("has nothing to say for signs alone", () => {
    expect(sentences("🎯🎯 !")).toEqual([]);
    expect(sentences("")).toEqual([]);
  });
  it("cuts long sentences without losing or repeating a word", () => {
    const text = "one two three, four five six ".repeat(40).trim() + ".";
    const list = sentences(text);
    expect(Math.max(...list.map((s) => s.spoken.length))).toBeLessThanOrEqual(260);
    expect(list.map((s) => s.spoken).join(" ").replace(/\s+/g, " ")).toBe(text);
    expect(sentences("x".repeat(600)).map((s) => s.spoken).join("")).toBe("x".repeat(600));
  });
  it("measures a word", () => {
    expect(wordAt("the bank's 53%, up", 4)).toEqual([4, 10]);
    expect(wordAt("the bank's 53%, up", 11)).toEqual([11, 14]);
  });
  describe("voices", () => {
    const voice = (name: string, lang: string) => ({ name, lang, voiceURI: name, localService: true, default: false });
    const names = (...voices: [string, string][]) => rankVoices(voices.map(([name, lang]) => voice(name, lang))).map(({ name }) => name);
    it("offers only men, the most natural first, when the device has any", () => {
      expect(names(["Ava (Natural)", "en-US"], ["Daniel", "en-GB"], ["Markus (Natural)", "de-DE"], ["Microsoft Andrew Online (Natural)", "en-US"]))
        .toEqual(["Microsoft Andrew Online (Natural)", "Daniel"]);
    });
    it("offers the most natural English voices on other devices", () => {
      expect(names(["Anna", "de-DE"], ["eSpeak", "en-GB"], ["Google US English", "en-US"], ["Ava (Natural)", "en-US"], ["Karen", "en_AU"]))
        .toEqual(["Ava (Natural)", "Google US English", "Karen", "eSpeak"]);
    });
  });
});

describe("passages", () => {
  const article = "First words. The bank fell. Then the bank fell. The end.";
  it("trusts offsets that still hold the words", () => {
    expect(locate(article, { text: "bank fell", start: 17, end: 26 })).toEqual({ start: 17, end: 26 });
  });
  it("finds the nearest occurrence after the article was edited", () => {
    expect(locate(article, { text: "bank fell", start: 38, end: 47 })).toEqual({ start: 37, end: 46 });
    expect(locate(article, { text: "bank fell", start: 0, end: 9 })).toEqual({ start: 17, end: 26 });
  });
  it("repairs highlights that were stored as running to the end of the article", () => {
    expect(locate(article, { text: "The bank fell.", start: 13, end: article.length })).toEqual({ start: 13, end: 27 });
  });
  it("matches a selection over two paragraphs, which has a line break the text has not", () => {
    expect(locate("One.Two.", { text: "One.\n\nTwo.", start: 0, end: 8 })).toEqual({ start: 0, end: 8 });
  });
  it("gives up on words that are gone", () => {
    expect(locate(article, { text: "credit union", start: 0, end: 5 })).toBeNull();
    expect(locate(article, { text: " \n", start: 0, end: 5 })).toBeNull();
  });
  it("clips at a word", () => {
    expect(clip("  a  short\nline ", 40)).toBe("a short line");
    expect(clip("one two three four", 12)).toBe("one two…");
  });
  it("links to the passage", () => {
    expect(passageUrl("https://x.y/p/a", "well-known, bank")).toBe("https://x.y/p/a#:~:text=well%2Dknown%2C%20bank");
    expect(passageUrl("https://x.y/p/a", "one two three four five six\n\nseven eight nine ten eleven twelve"))
      .toBe("https://x.y/p/a#:~:text=one%20two%20three%20four%20five,eight%20nine%20ten%20eleven%20twelve");
    expect(passageUrl("https://x.y/p/a", " ")).toBe("https://x.y/p/a");
  });
  it("writes notes as Markdown", () => {
    expect(passagesMarkdown("T", "u", [{ text: "a\n\nb", note: "mine" }, { text: "c", note: null }])).toBe("# T\n\nu\n\n> a\n>\n> b\n\nmine\n\n> c\n");
  });
});

describe("prefs", () => {
  it("keeps what older versions stored", () => {
    const old = { fontSize: "19px", fontFamily: "'Inter',sans-serif", theme: "sepia" };
    expect(parsePrefs(JSON.stringify(old))).toEqual(old);
  });
  it("drops anything it does not know", () => {
    expect(parsePrefs('{"fontSize":"900px","fontFamily":"x;}","theme":"neon","spacing":9,"width":"1","rate":99,"focus":"yes"}')).toEqual({});
    expect(parsePrefs("not json")).toEqual({});
    expect(parsePrefs("null")).toEqual({});
    expect(parsePrefs(null)).toEqual({});
  });
  it("sets the same variables before the first paint as after it", () => {
    const prefs = { fontSize: "21px", fontFamily: "'Inter',sans-serif", spacing: 2, width: 44, theme: "sepia", figures: false };
    const style: Record<string, string> = {}, dataset: Record<string, string> = {}, classes = new Set(["light-mode"]);
    const html = { style: { setProperty: (k: string, v: unknown) => { style[k] = String(v); } }, dataset, classList: { toggle: (c: string, on: boolean) => { if (on) classes.add(c); else classes.delete(c); } } };
    const run = (pathname: string) => new Function("location", "localStorage", "document", PREFS_SCRIPT)({ pathname }, { getItem: () => JSON.stringify(prefs) }, { documentElement: html });
    run("/library");
    expect(style).toEqual({});
    run("/p/a");
    expect(style).toEqual(prefVariables(prefs));
    expect([...classes]).toEqual(["lb-sepia"]);
    expect(dataset).toEqual({ rdFigures: "off", readerTheme: "sepia", amrTheme: "light" });
  });
});
