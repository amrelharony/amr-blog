import { parseDocument } from "htmlparser2";
import { describe, expect, it } from "vitest";
import { renderArticleHtml } from "@/lib/markdown/parse";
import { cleanAddress, htmlToMarkdown as md } from "./paste";

const text = (html: string): string => {
  let out = "";
  const walk = (nodes: ReturnType<typeof parseDocument>["children"]) => nodes.forEach((n) => { if (n.type === "text") out += n.data; else if ("children" in n) walk(n.children); });
  walk(parseDocument(html).children);
  return out.replace(/\s+/g, " ").trim();
};
const shown = (html: string) => renderArticleHtml(md(html));

describe("words and paragraphs", () => {
  it("keeps paragraphs, breaks and marks", () => {
    expect(md("<p>One <b>two</b> <i>three</i> <s>four</s> <code>five</code></p><p>Six<br>seven</p>")).toBe("One **two** *three* ~~four~~ `five`\n\nSix\nseven");
    expect(md("<div>One</div><div>Two</div><div><br></div><div>Three</div>")).toBe("One\n\nTwo\n\nThree");
    expect(md("One<br><br>Two")).toBe("One\n\nTwo");
    expect(md("just words")).toBe("just words");
    expect(md("")).toBe("");
    expect(md("<p>&nbsp;</p><p> </p><img src=x>")).toBe("");
  });
  it("joins marks that touch and keeps spaces outside them", () => {
    expect(md("<b>one</b><b> two </b>three")).toBe("**one two** three");
    expect(md("<b>one <i>two</i></b> <i>three</i>")).toBe("**one _two_** *three*");
    expect(md("<p>a<b> b </b>c</p>")).toBe("a **b** c");
  });
  it("nests marks so that the site reads them", () => {
    expect(md("<b><i>both</i></b>")).toBe("***both***");
    expect(md("<i><b>one</b> two</i>")).toBe("_**one** two_");
    expect(shown("<b><i>a</i> b <i>c</i></b> d")).toBe("<p><strong><em>a</em> b <em>c</em></strong> d</p>\n");
    expect(shown("wo<b>r</b>d <b>a</b><i>b</i>")).toContain("wo<strong>r</strong>d <strong>a</strong>");
  });
  it("moves a colon out of bold where the stars would show", () => {
    expect(md("<b>Note:</b>text")).toBe("**Note**:text");
    expect(md("<b>Note:</b> text")).toBe("**Note:** text");
    expect(md("a<b>(b)</b>")).toBe("a(b)");
    expect(shown("<b>Note:</b>text")).toContain("<strong>Note</strong>:text");
  });
  it("cleans up odd spaces", () => {
    expect(md("<p>one&nbsp;&nbsp;two\n   three\u200b\u00adx</p>")).toBe("one two threex");
    expect(md("<p>👨‍👩‍👧 family</p>")).toBe("👨‍👩‍👧 family");
  });
  it("reads raised figures", () => {
    expect(md("10 m<sup>2</sup>, CO<sub>2</sub>, the 1<sup>st</sup>")).toBe("10 m², CO₂, the 1st");
  });
  it("reads line breaks in text that keeps them", () => {
    expect(md('<span style="white-space: pre-wrap;">One\n\nTwo\nthree</span>')).toBe("One\n\nTwo\nthree");
    expect(md("<p>One\ntwo</p>")).toBe("One two");
  });
  it("drops what is not words", () => {
    expect(md("<style>p{color:red}</style><script>alert(1)</script><p>One<img src=a alt=b><svg><text>x</text></svg></p><button>Copy</button><!-- no --><iframe src=x>y</iframe>")).toBe("One");
    expect(md('<p>One<span style="display:none">no</span><span hidden>no</span><span class="visually-hidden">no</span></p>')).toBe("One");
  });
});

describe("headings", () => {
  it("keeps levels and leaves out bold", () => {
    expect(md("<h2><b>One</b></h2><h3>Two <i>x</i><br>y</h3><p>z</p>")).toBe("## One\n\n### Two *x* y\n\nz");
    expect(md("<h2></h2><h2>&nbsp;</h2>")).toBe("");
  });
  it("makes room for the article's own title", () => {
    expect(md("<h1>Title</h1><h2>Part</h2>")).toBe("## Title\n\n## Part");
    expect(md("<h1>A</h1><h2>b</h2><h1>C</h1>")).toBe("## A\n\n### b\n\n## C");
  });
});

describe("lists", () => {
  it("nests, numbers and keeps paragraphs in items", () => {
    expect(md("<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>")).toBe("- a\n  - b\n- c");
    expect(md("<ol><li>a<ol><li>b</li><li>c</li></ol></li><li>d</li></ol>")).toBe("1. a\n   1. b\n   2. c\n2. d");
    expect(md("<ol start=3><li>a</li><li>b</li></ol>")).toBe("3. a\n4. b");
    expect(md("<ul><li><p>a</p><p>b</p></li><li>c</li></ul>")).toBe("- a\n\n  b\n\n- c");
    expect(md("<ul><li>a<br>b</li></ul>")).toBe("- a\n  b");
    expect(md("<p>x</p><ul><li>a</li></ul><p>y</p>")).toBe("x\n\n- a\n\ny");
  });
  it("reads nested lists that stand beside their item, as in Google Docs", () => {
    expect(md("<ul><li><p>a</p></li><ul><li><p>b</p></li></ul><li><p>c</p></li></ul>")).toBe("- a\n  - b\n- c");
  });
  it("reads ticked boxes", () => {
    expect(md('<ul><li role="checkbox" aria-checked="true"><p>a</p></li><li role="checkbox" aria-checked="false">b</li></ul>')).toBe("- [x] a\n- [ ] b");
    expect(md('<ul><li><input type="checkbox" checked> a</li><li><input type="checkbox"> b</li></ul>')).toBe("- [x] a\n- [ ] b");
  });
  it("reads lists that were typed", () => {
    expect(md("Three things:<br>• one<br>• two<br>Done")).toBe("Three things:\n\n- one\n- two\n\nDone");
    expect(md("<p>• one</p><p>• two</p>")).toBe("- one\n- two");
    expect(md("<p>1. one</p><p>2. two</p><p>3. three</p>")).toBe("1. one\n2. two\n3. three");
    expect(md("<p>1. one<br>2. two</p>")).toBe("1. one\n2. two");
  });
  it("does not take a year or a dash for a list", () => {
    expect(md("<p>2024. A good year</p>")).toBe("2024\\. A good year");
    expect(md("<p>- said nobody</p>")).toBe("\\- said nobody");
    expect(md("<p>3. third</p><p>5. fifth</p>")).toBe("3\\. third\n\n5\\. fifth");
  });
});

describe("a link right after an exclamation mark", () => {
  it("does not become a picture", () => {
    expect(md('<p>Wow!<a href="https://a.com">this</a></p>')).toBe("Wow\\![this](https://a.com)");
  });
});

describe("other blocks", () => {
  it("quotes", () => {
    expect(md("<blockquote><p>a</p><p>b</p></blockquote><p>c</p>")).toBe("> a\n>\n> b\n\nc");
    expect(md("<blockquote><ul><li>a</li></ul></blockquote>")).toBe("> - a");
    expect(md("<blockquote></blockquote>")).toBe("");
  });
  it("code", () => {
    expect(md('<pre><code class="language-js">const a = 1;\n  *b*;\n</code></pre>')).toBe("```js\nconst a = 1;\n  *b*;\n```");
    expect(md("<pre>a<br>b</pre>")).toBe("```\na\nb\n```");
    expect(md('<pre><div>js<button>Copy code</button></div><div><code class="hljs language-js"><span>a</span>\nb</code></div></pre>')).toBe("```js\na\nb\n```");
    expect(md("<pre>```\nx\n```</pre>")).toBe("````\n```\nx\n```\n````");
    expect(md("<p><code>a`b</code> <code>*</code></p>")).toBe("``a`b`` `*`");
  });
  it("lines from a code editor, which may be Markdown already", () => {
    const from = (lines: string[]) => `<div style="color:#ccc;font-family:Consolas, 'Courier New', monospace;white-space:pre;">${lines.map((l) => (l ? `<div><span style="color:#fff">${l}</span></div>` : "<br>")).join("")}</div>`;
    expect(md(from(["let a = 1;", "", "a++;"]))).toBe("```\nlet a = 1;\n\na++;\n```");
    expect(md(from(["## Heading", "", "- **a**", "- b"]))).toBe("## Heading\n\n- **a**\n- b");
  });
  it("tables", () => {
    expect(md("<table><tr><th>A</th><th align=right>B</th></tr><tr><td>a|b</td><td><p>1</p><p>2</p></td></tr></table>")).toBe("| A | B |\n| --- | ---: |\n| a\\|b | 1 2 |");
    expect(md("<table><thead><tr><td><b>A</b></td><td>B</td></tr></thead><tbody><tr><td colspan=2><b>x</b></td></tr></tbody></table>")).toBe("| A | B |\n| --- | --- |\n| **x** | |");
    expect(md("<table><tr><td>A</td><td>B</td></tr><tr><td rowspan=2>x</td><td>1</td></tr><tr><td>2</td></tr></table>")).toBe("| A | B |\n| --- | --- |\n| x | 1 |\n| | 2 |");
    expect(shown("<table><tr><td>A</td><td>B</td></tr><tr><td>x</td><td><ul><li>1</li><li>2</li></ul></td></tr></table>")).toContain("<td>• 1 • 2</td>");
  });
  it("tables that only arrange a page", () => {
    expect(md("<table><tr><td><h2>A</h2><p>b</p></td></tr></table>")).toBe("## A\n\nb");
    expect(md("<table><tr><td>a</td><td>b</td></tr></table>")).toBe("a\n\nb");
  });
  it("rules", () => {
    expect(md("<p>a</p><hr><hr><p>b</p><hr>")).toBe("a\n\n---\n\nb");
  });
});

describe("links", () => {
  it("unwraps redirects and drops what only follows readers around", () => {
    expect(cleanAddress("https://www.google.com/url?q=https://a.com/x%3Fid%3D1%26utm_source%3Dy&sa=D&source=docs&ust=1")).toBe("https://a.com/x?id=1");
    expect(cleanAddress("https://a.com/x?utm_source=a&id=2&UTM_medium=b&fbclid=c#part")).toBe("https://a.com/x?id=2#part");
    expect(cleanAddress("https://a.com/x?utm_source=a")).toBe("https://a.com/x");
    expect(cleanAddress("https://www.linkedin.com/in/amr?miniProfileUrn=urn%3Ali&lipi=x")).toBe("https://www.linkedin.com/in/amr");
    expect(cleanAddress("https://eur01.safelinks.protection.outlook.com/?url=https%3A%2F%2Fa.com%2Fb&data=05")).toBe("https://a.com/b");
    expect(cleanAddress("https://l.facebook.com/l.php?u=https%3A%2F%2Fa.com%2F%3Ffbclid%3D1&h=2")).toBe("https://a.com/");
    expect(cleanAddress("https://a.com/?q=a%20b&x")).toBe("https://a.com/?q=a%20b&x");
  });
  it("refuses what leads nowhere", () => {
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "file:///C:/a.docx", "#part", "/relative", "about:blank", ""]) expect(cleanAddress(bad)).toBe("");
    expect(md('<a href="javascript:alert(1)">x</a> <a href="#y">z</a>')).toBe("x z");
  });
  it("writes them", () => {
    expect(md('<p>See <a href="https://a.com/x">the <b>report</b></a>.</p>')).toBe("See [the report](https://a.com/x).");
    expect(md('<b>See <a href="https://a.com">this</a></b>')).toBe("**See [this](https://a.com)**");
    expect(md('<a href="https://a.com/x?utm_source=y">https://a.com/x?utm_source=y</a>')).toBe("https://a.com/x");
    expect(md('<a href="https://a.com/a(b">a [b</a>')).toBe("[a \\[b](https://a.com/a%28b)");
    expect(md('<a href="https://a.com"><img src=x></a>')).toBe("");
    expect(md('<a href="mailto:a@b.com"> a@b.com </a>!')).toBe("[a@b.com](mailto:a@b.com) !");
    expect(md('<a href="https://a.com"><h3>Card</h3><p>Words</p></a>')).toBe("### [Card](https://a.com)\n\n[Words](https://a.com)");
  });
  it("leaves the small links beside headings out", () => {
    expect(md('<h2>Part <a class="anchor" href="https://a.com/#part">#</a></h2>')).toBe("## Part");
  });
});

describe("signs that would turn into Markdown", () => {
  it("gets a backslash only where it matters", () => {
    expect(md("<p>5 * 3 = 15, a_b_c, #tag, price*, C#, 1 &lt; 2, AT&amp;T, [1]</p>")).toBe("5 * 3 = 15, a_b_c, #tag, price*, C#, 1 < 2, AT&T, [1]");
    expect(md("<p>*not* _this_ `or` [that](x) &lt;b&gt; &amp;lt;</p>")).toBe("\\*not\\* \\_this\\_ \\`or\\` \\[that](x) \\<b> \\&lt;");
    expect(md("<p># one</p><p>&gt; two</p><p>a<br>---</p><p>[x]: https://a.com</p>")).toBe("\\# one\n\n\\> two\n\na\n\\---\n\n\\[x]: https://a.com");
    expect(md("<p>https://a.com/_a_/*b*?c=~d~</p>")).toBe("https://a.com/_a_/*b*?c=~d~");
  });
  it("shows on the site as it stood", () => {
    for (const t of ["*a* b", "a ** b ** c", "~5-~6 and ~~x~~", "<script>alert(1)</script>", "&lt; &amp; &nbsp;", "\\*x\\*", "- - -", "1) one", "+ plus", "`a` ``b``", "[a](b) ![c](d)", "__init__ and _x", "2 > 1 < 3", "a | b", "===", "# #", "C:\\new\\folder", "5*3*2", "<https://a.com>", "=====\n====="]) {
      const html = `<p>${t.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`;
      expect(text(shown(html)), t).toBe(t.replace(/\s+/g, " "));
      expect(shown(html), t).not.toMatch(/<(?:em|strong|del|code|script|ul|ol|h\d|blockquote|hr)/);
    }
  });
});

describe("Google Docs", () => {
  const doc = `<meta charset='utf-8'><meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1b2c"><h1 dir="ltr" style="line-height:1.38;"><span style="font-size:20pt;font-family:Arial;color:#000;font-weight:400;font-style:normal;text-decoration:none;white-space:pre-wrap;">Open banking</span></h1><p dir="ltr"><span style="font-weight:400;font-style:normal;white-space:pre-wrap;">Banks share </span><span style="font-weight:700;font-style:normal;white-space:pre-wrap;">data</span><span style="font-weight:400;font-style:italic;white-space:pre-wrap;"> safely</span><span style="font-weight:400;">, says </span><a href="https://www.google.com/url?q=https://a.com/r?utm_source%3Dx&amp;sa=D&amp;ust=17" style="text-decoration:none;"><span style="font-weight:400;color:#1155cc;text-decoration:underline;">the report</span></a><span style="font-weight:400;">.</span></p><br /><ol style="margin-top:0;"><li dir="ltr" style="list-style-type:decimal;font-weight:400;" aria-level="1"><p dir="ltr" role="presentation"><span style="font-weight:400;">First</span></p></li><ol><li dir="ltr" aria-level="2"><p role="presentation"><span style="font-weight:400;">Inner</span></p></li></ol><li dir="ltr" aria-level="1"><p role="presentation"><span style="font-weight:400;">Second</span></p></li></ol><h1 dir="ltr"><span>Next</span></h1><p><span style="text-decoration:line-through;font-weight:400">gone</span></p></b><br class="Apple-interchange-newline">`;
  it("comes through whole", () => {
    expect(md(doc)).toBe("## Open banking\n\nBanks share **data** *safely*, says [the report](https://a.com/r).\n\n1. First\n   1. Inner\n2. Second\n\n## Next\n\n~~gone~~");
  });
});

describe("Word", () => {
  const item = (level: number, mark: string, words: string, symbol = "Symbol") => `<p class=MsoListParagraphCxSpMiddle style='margin-left:.5in;text-indent:-.25in;mso-list:l0 level${level} lfo1'><![if !supportLists]><span style='font-family:${symbol};mso-fareast-font-family:${symbol}'><span style='mso-list:Ignore'>${mark}<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp; </span></span></span><![endif]>${words}<o:p></o:p></p>`;
  const page = (body: string) => `<html xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"><head><meta name=Generator content="Microsoft Word 15"><!--[if gte mso 9]><xml><o:OfficeDocumentSettings><o:AllowPNG/></o:OfficeDocumentSettings></xml><![endif]--><style><!-- p.MsoNormal {margin:0in} --></style></head><body lang=EN-US style='tab-interval:.5in'><!--StartFragment-->${body}<!--EndFragment--></body></html>`;
  it("reads paragraphs, marks and wrapped lines", () => {
    expect(md(page(`<h1>Title<o:p></o:p></h1><p class=MsoNormal><b style='mso-bidi-font-weight:normal'>Bold</b> and\r\nplain<span style='mso-spacerun:yes'>  </span>text.<o:p></o:p></p><p class=MsoNormal><o:p>&nbsp;</o:p></p>`))).toBe("## Title\n\n**Bold** and plain text.");
  });
  it("makes lists of the paragraphs that only look like one", () => {
    expect(md(page(item(1, "·", "One") + item(2, "o", "Inner", '"Courier New"') + item(1, "·", "Two <b>b</b>")))).toBe("- One\n  - Inner\n- Two **b**");
    expect(md(page(item(1, "1.", "One") + item(2, "a.", "Inner") + item(2, "b.", "Also") + item(1, "2.", "Two") + "<p class=MsoNormal>After</p>"))).toBe("1. One\n   1. Inner\n   2. Also\n2. Two\n\nAfter");
    expect(md(page(item(2, "·", "Starts deep") + item(1, "·", "Then not")))).toBe("- Starts deep\n- Then not".replace("- Starts", "- Starts"));
  });
  it("keeps the number of a numbered heading", () => {
    expect(md(page("<h2 style='mso-list:l1 level1 lfo2'><![if !supportLists]><span style='mso-list:Ignore'>1.<span>&nbsp; </span></span><![endif]>Scope</h2>"))).toBe("## 1. Scope");
  });
  it("leaves remarks and struck changes behind", () => {
    expect(md(page(`<p class=MsoNormal>Kept<del cite="mailto:x" datetime="2026-01-01"> old</del><ins cite="mailto:x"> new</ins><a style='mso-comment-reference:A_1'></a><span class=MsoCommentReference><span style='font-size:8pt'><a class=msocomanchor href="#_msocom_1">[A1]</a></span></span></p><div style='mso-element:comment-list'><p class=MsoCommentText>Remark</p></div>`))).toBe("Kept new");
  });
  it("turns its footnotes into the site's", () => {
    const out = md(page(`<p class=MsoNormal>Fact<a style='mso-footnote-id:ftn1' href="#_ftn1" name="_ftnref1"><span class=MsoFootnoteReference>[1]</span></a>.</p><div style='mso-element:footnote-list'><br clear=all><hr align=left size=1 width="33%"><div style='mso-element:footnote' id=ftn1><p class=MsoFootnoteText><a style='mso-footnote-id:ftn1' href="#_ftnref1" name="_ftn1"><span>[1]</span></a> The <i>source</i> of it.</p></div></div>`));
    expect(out).toBe("Fact[^1].\n\n[^1]: The *source* of it.");
    expect(renderArticleHtml(out)).toContain("lb-footnote-item");
  });
  it("shows a note that is only an address", () => {
    const out = md(page(`<p>Fact<a href="#_ftn1">[1]</a>.</p><div style='mso-element:footnote-list'><div><p><a href="#_ftnref1">[1]</a> https://a.com/x</p></div></div>`));
    expect(renderArticleHtml(out)).toContain("lb-footnote-item");
  });
  it("reads quotes and tables", () => {
    expect(md(page("<p class=MsoQuote><i>One</i></p><p class=MsoQuote>Two</p>"))).toMatch(/^> \*?One\*?\n>\n> Two$/);
    expect(md(page("<table class=MsoTableGrid><tr><td><p class=MsoNormal><b>A</b><o:p></o:p></p></td><td><p class=MsoNormal>B</p></td></tr><tr><td><p class=MsoNormal>1</p></td><td><p class=MsoNormal><o:p>&nbsp;</o:p></p></td></tr></table>"))).toBe("| A | B |\n| --- | --- |\n| 1 | |");
  });
  it("reads Word on the web, where every item is a list of its own", () => {
    const li = (level: number, words: string, tag = "ul", start = 1) => `<div class="ListContainerWrapper"><${tag} class="BulletListStyle1" start="${start}"><li data-aria-level="${level}" aria-level="${level}"><p class="Paragraph"><span class="TextRun"><span class="NormalTextRun">${words}</span></span><span class="EOP">&nbsp;</span></p></li></${tag}></div>`;
    expect(md(li(1, "One") + li(2, "Inner") + li(1, "Two"))).toBe("- One\n  - Inner\n- Two");
    expect(md(li(1, "One", "ol", 1) + li(1, "Two", "ol", 2))).toBe("1. One\n2. Two");
  });
});

describe("LinkedIn", () => {
  it("reads a post", () => {
    expect(md('<div class="update-components-text"><span dir="ltr">Big news in <a href="https://www.linkedin.com/feed/hashtag/?keywords=fintech&highlightedUpdateUrns=x"><span class="visually-hidden">hashtag</span><span>#</span>fintech</a>.<br><br>Thanks <a href="https://www.linkedin.com/in/dina?miniProfileUrn=urn">Dina</a><br>• one<br>• two</span></div>'))
      .toBe("Big news in #fintech.\n\nThanks [Dina](https://www.linkedin.com/in/dina)\n\n- one\n- two");
  });
});

describe("anything at all", () => {
  const seed = (n: number) => () => (n = (n * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const random = seed(11), pick = <T,>(all: readonly T[]) => all[Math.floor(random() * all.length)];
  const words = ["one", "two", "a_b", "AT&T", "(q)", "“z”", "مرحبا", "🤖", "5*3*2", "it’s", "x.", "y:", "z!", "-", "*", "~5", "[1]", "C:\\a\\b", "<b>", "&amp;", "[x](y)", "1.", "#", "snake_case_"];
  const wraps = ["b", "i", "s", "span", 'a href="https://a.com/x"', "em", "strong"];
  const make = (depth: number, join: string): string => Array.from({ length: 1 + Math.floor(random() * 4) }, () => {
    if (depth && random() < 0.5) { const w = pick(wraps); return `<${w}>${make(depth - 1, join)}</${w.split(" ")[0]}>`; }
    return pick(words).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  }).join(join);
  it("never loses, adds or changes a word", () => {
    const wrong: string[] = [];
    for (let i = 0; i < 4000; i++) {
      const html = `<p>${make(3, " ")}</p>`, was = text(html), now = text(shown(html));
      if (was !== now) wrong.push(`${html}\n   ${md(html)}\n   ${was}\n   ${now}`);
    }
    expect(wrong.slice(0, 6)).toEqual([]);
  });
  it("never lets HTML through", () => {
    for (let i = 0; i < 2000; i++) {
      const html = `<div>${make(3, "")}<p>&lt;img src=x onerror=y&gt; &lt;script&gt;</p></div>`;
      expect(md(html).replace(/`[^`]*`/g, "")).not.toMatch(/(?<!\\)<[a-z/!]/i);
    }
  });
  it("is quick on a long document and on a hostile one", () => {
    const started = performance.now();
    md("<p>Some <b>bold</b> words and a <a href='https://a.com'>link</a>.</p>".repeat(5000));
    md("<div>".repeat(600) + "x" + "</div>".repeat(600));
    md(`<p>${"[".repeat(20000)}</p>`);
    md(`<p>${"*a".repeat(20000)}</p>`);
    md(`<p>${"_ ".repeat(20000)}</p>`);
    expect(performance.now() - started).toBeLessThan(4000);
  });
});
