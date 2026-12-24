import { describe, expect, it } from "vitest";
import { renderArticleHtml } from "./parse";

describe("bold as word processors write it", () => {
  it("is bold when it touches the next word", () => {
    expect(renderArticleHtml("**Growth:**When teams meet")).toBe("<p><strong>Growth:</strong> When teams meet</p>\n");
    expect(renderArticleHtml("- **Trust: **Metaphors help")).toContain("<strong>Trust:</strong> Metaphors help");
    expect(renderArticleHtml("**A [link](https://example.com):**now")).toContain('<strong>A <a href="https://example.com">link</a>:</strong> now');
  });
  it("leaves standard bold, sums and code alone", () => {
    expect(renderArticleHtml("**One** and **two:** three")).toBe("<p><strong>One</strong> and <strong>two:</strong> three</p>\n");
    expect(renderArticleHtml("2 ** 3 ** 4")).toBe("<p>2 ** 3 ** 4</p>\n");
    expect(renderArticleHtml("`**a:**b`")).toBe("<p><code>**a:**b</code></p>\n");
    expect(renderArticleHtml("***Both:*** yes")).toContain("<strong>Both:</strong>");
  });
});

describe("footnotes", () => {
  it("keep links and bold, and each line is its own note", () => {
    const html = renderArticleHtml('One[^1] two[^2].\n\n[^1]: See **this** [report](https://example.com) & more\n[^2]: Second <script>alert(1)</script>"note"');
    expect(html).toContain('<strong>this</strong> <a href="https://example.com">report</a> &amp; more');
    expect(html).toContain('data-fn-text="See this report &amp; more"');
    expect(html).toContain('id="fn-2"');
    expect(html).not.toContain("[^2]");
    expect(html).not.toContain("<script");
  });
  it("may be only an address or one word", () => {
    const html = renderArticleHtml("One[^1].\n\n[^1]: https://example.com/report");
    expect(html).toContain('id="fn-1"');
    expect(html).toContain('class="lb-fn-ref"');
  });
});

describe("callouts and lists", () => {
  it("take a list, a gap or a title after the marker", () => {
    for (const text of ["> [!WARNING]\n> - item one\n> - item two", "> [!WARNING]\n>\n> item one", "> [!WARNING] item one"]) {
      const html = renderArticleHtml(text);
      expect(html).toContain('class="callout callout-warning"');
      expect(html).toContain("item one");
      expect(html).not.toMatch(/\[!|<p><\/p>/);
    }
  });
  it("go on counting after a paragraph", () => {
    expect(renderArticleHtml("1. First\n2. Second\n\nWords\n\n3. Third")).toContain('<ol start="3">');
  });
});
