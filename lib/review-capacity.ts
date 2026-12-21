import type { Metadata } from "next";
import { author, community, preview, publisher, SITE, website } from "./community";

export const reviewLanguages = {
  en: SITE + "/review-capacity",
  ar: SITE + "/ar/review-capacity",
  "x-default": SITE + "/review-capacity",
};
export const reviewDate = "2026-12-21";
export type ReviewLanguage = "en" | "ar";

export const reviewCopy = {
  en: {
    title: "How much human review can a banking AI pilot handle?",
    headline: "Same 60 cases. Why did review take two hours longer?",
    description: "Follow a fictional bank’s payment queue from 25% to 50% exceptions. See why review rises from five to seven hours and test a four-hour limit with Amr Elharony.",
    byline: author.name,
    profile: author.url,
    locale: "en_GB",
  },
  ar: {
    title: "كم حالة يستطيع فريق البنك مراجعتها في أربع ساعات؟",
    headline: "ستون حالة كل يوم. لماذا زاد وقت المراجعة ساعتين؟",
    description: "تمرين مع عمرو الحاروني عن تجربة للذكاء الاصطناعي في بنك افتراضي. كيف يرتفع وقت المراجعة من خمس ساعات إلى سبع حين تتضاعف نسبة الحالات الاستثنائية؟",
    byline: "عمرو الحاروني",
    profile: author.url + "ar",
    locale: "ar_EG",
  },
};

export function reviewMetadata(lang: ReviewLanguage): Metadata {
  const { title, description, byline, profile, locale } = reviewCopy[lang];
  const url = reviewLanguages[lang];
  const fullTitle = title + " | " + byline;
  return {
    title: { absolute: fullTitle }, description,
    alternates: { canonical: url, languages: reviewLanguages },
    authors: [{ name: byline, url: profile }],
    openGraph: {
      type: "article", title: fullTitle, description, url, siteName: community.name,
      locale, alternateLocale: reviewCopy[lang === "en" ? "ar" : "en"].locale,
      publishedTime: reviewDate, authors: [profile], images: [preview],
    },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [preview] },
  };
}

export function reviewArticle(lang: ReviewLanguage) {
  const { headline, description, byline, profile } = reviewCopy[lang];
  const url = reviewLanguages[lang];
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": url + "#article",
    url, headline, description, inLanguage: lang, datePublished: reviewDate,
    mainEntityOfPage: url, image: preview.url,
    author: { ...author, name: byline, alternateName: reviewCopy[lang === "en" ? "ar" : "en"].byline, url: profile },
    publisher, isPartOf: website,
    ...(lang === "ar"
      ? { translationOfWork: { "@id": reviewLanguages.en + "#article" } }
      : { workTranslation: { "@id": reviewLanguages.ar + "#article" } }),
  };
}

// Every case receives the first check. Only the investigation is additional.
export function reviewScenario(percent: number) {
  const exceptions = 60 * percent / 100;
  const extra = exceptions * 8;
  const minutes = 60 * 3 + extra;
  const average = minutes / 60;
  return { percent, exceptions, extra, minutes, average, capacity: Math.floor(240 / average) };
}
