import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import EnglishPage, { metadata as english } from "@/app/review-capacity/page";
import ArabicPage, { metadata as arabic } from "@/app/ar/review-capacity/page";
import robots from "@/app/robots";
import { author, publisher, SITE } from "./community";
import { reviewArticle, reviewLanguages, reviewScenario } from "./review-capacity";

describe("Banking review exercise", () => {
  it("adds investigation to every first check, flooring whole-case capacity", () => {
    const monday = reviewScenario(25);
    const tuesday = reviewScenario(50);
    expect(monday).toEqual({ percent: 25, exceptions: 15, extra: 120, minutes: 300, average: 5, capacity: 48 });
    expect(tuesday).toEqual({ percent: 50, exceptions: 30, extra: 240, minutes: 420, average: 7, capacity: 34 });
    expect(tuesday.minutes - monday.minutes).toBe(120);
    expect(reviewScenario(0).minutes).toBe(180);
  });

  it("keeps drafts private without blocking the English article", () => {
    for (const rule of [robots().rules].flat()) {
      const disallowed = [rule.disallow].flat();
      expect(disallowed).toContain("/review/");
      expect(disallowed).not.toContain("/review");
      expect(disallowed).not.toContain("/review-capacity");
    }
  });

  for (const [lang, Page, metadata] of [["en", EnglishPage, english], ["ar", ArabicPage, arabic]] as const) {
    it("matches visible and machine-readable article content in " + lang, () => {
      const ar = lang === "ar";
      const url = SITE + (ar ? "/ar" : "") + "/review-capacity";
      const html = renderToStaticMarkup(createElement(Page));
      const article = reviewArticle(lang);
      expect(metadata.alternates).toEqual({ canonical: url, languages: reviewLanguages });
      expect(metadata.openGraph).toMatchObject({ url, type: "article", description: article.description });
      expect(article).toMatchObject({ inLanguage: lang, url, author: { "@id": author["@id"] }, publisher });
      expect(html).toContain('lang="' + lang + '" dir="' + (ar ? "rtl" : "ltr") + '"');
      expect(html).toContain('<h1>' + article.headline + '</h1>');
      expect(html).toContain('rel="author">' + article.author.name);
      expect(html).toContain(JSON.stringify(article));
      expect(html).toContain('href="' + (ar ? "" : "/ar") + '/review-capacity"');
      for (const link of ["/agentic-banking#review-time", "/agentic-banking#review-50", "/human-ai/?chapter=8", "/mentoring#fintech-careers", "/podcast#conversations"]) {
        expect(html).toContain(link + '"');
      }
      expect(html).toContain("<td>48</td><td>34</td>");
    });
  }
});
