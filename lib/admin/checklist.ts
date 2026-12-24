// What an article still needs before it goes out, each point in a sentence.
import { count } from "./time";
import { headings, tidyTags } from "./editing";

export interface CheckItem {
  id: "title" | "content" | "excerpt" | "summary" | "category" | "tags" | "headings" | "slug" | "pictures";
  ok: boolean;
  /** The article can't go out without it. Only a missing title or text; one that is too long or short is advice. */
  must: boolean;
  says: string;
}

const TITLE = 70, SHORT = 150, LONG = 300, EXCERPT = [60, 200], TAGS = [2, 6];

const FENCES = /^ {0,3}(`{3,}|~{3,})[\s\S]*?(?:^ {0,3}\1.*$|$(?![\s\S]))/gm;

/** Words as a reader counts them: signs and code do not count. */
export const wordCount = (md: string) => md.replace(FENCES, "").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/** Where the text shows a picture, not counting code; -1 when it shows none. */
export function pictureAt(md: string): number {
  // Code is blanked out at its full length, so that the place found is the place in the text.
  const blank = (code: string) => " ".repeat(code.length);
  return md.replace(FENCES, blank).replace(/`[^`\n]+`/g, blank).search(/(?<!\\)!\[[^\]]*\]\(|<img\b/i);
}

export function checklist(a: { title: string; content: string; excerpt: string; tldr: string; category: string; tags: string[]; slug: string }): CheckItem[] {
  const title = a.title.trim().length, excerpt = a.excerpt.trim().length, words = wordCount(a.content), parts = headings(a.content).length;
  const tags = tidyTags(a.tags).length, slug = a.slug.trim();
  const item = (id: CheckItem["id"], ok: boolean, says: string, must = false): CheckItem => ({ id, ok, must, says });
  return [
    !title ? item("title", false, "Give the article a title.", true)
      : title > TITLE ? item("title", false, `The title has ${title} characters. Search results cut it after about ${TITLE}.`)
        : item("title", true, "The title fits in search results.", true),
    !words ? item("content", false, "Write the text.", true)
      : words < SHORT ? item("content", false, `The text has ${count(words, "word")}, which is short for an article.`)
        : item("content", true, `The text has ${count(words, "word")}.`, true),
    item("headings", parts > 0 || words <= LONG, parts ? `${count(parts, "heading")} ${parts === 1 ? "divides" : "divide"} the text.`
      : words > LONG ? "Add a heading or two. The contents list beside the article is made of them." : "The text is short enough to go without headings."),
    // The site takes every picture out (lib/markdown/sanitize.ts), and nothing on the page says so.
    ...(pictureAt(a.content) < 0 ? [] : [item("pictures", false, "There is a picture in the text, and readers see nothing in its place. Make it a link, or take it out.")]),
    item("excerpt", excerpt >= EXCERPT[0] && excerpt <= EXCERPT[1], !excerpt ? "Write an excerpt. It stands under the title in lists and search results."
      : excerpt < EXCERPT[0] ? `The excerpt has ${count(excerpt, "character")}. Say a little more, up to ${EXCERPT[1]}.`
        : excerpt > EXCERPT[1] ? `The excerpt has ${count(excerpt, "character")}. Search results cut it after about ${EXCERPT[1]}.` : "The excerpt has a good length."),
    item("summary", !!a.tldr.trim(), a.tldr.trim() ? "The summary is written." : "Add a summary. Readers see it as key takeaways above the text."),
    item("category", !!a.category.trim(), a.category.trim() ? `It goes under ${a.category.trim()}.` : "Choose a category."),
    item("tags", tags >= TAGS[0] && tags <= TAGS[1], !tags ? "Add tags, two to six of them." : tags < TAGS[0] ? "One tag is there. Add at least one more."
      : tags > TAGS[1] ? `${tags} tags are a lot. Keep the ${TAGS[1]} that fit best.` : `${tags} tags are set.`),
    item("slug", /^[a-z\d]+(?:-[a-z\d]+)*$/.test(slug) && slug.length <= 80, !slug ? "The address is empty. Write one in Latin letters."
      : /[^a-z\d-]/.test(slug) ? "Use only small Latin letters, numbers and hyphens in the address."
        : slug.length > 80 ? "The address is too long. Keep it under 80 characters."
          : /^-|-$|--/.test(slug) ? "The address has a hyphen too many." : "The address is ready."),
  ];
}
