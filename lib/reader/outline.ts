// The contents of an article, worked out on the server: the rail beside the text is
// there from the first paint, and links to a section work without JavaScript.
import { assignHeadingIds, type TocItem } from "@/lib/toc";

const HEADING = /<h([23])((?:\s[^>]{0,400})?)>([\s\S]{0,2000}?)<\/h\1>/g;
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };

/** Signs at the end of a heading say nothing in a list, and take up a line of it. */
const SIGNS = /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200d\ufe0f\u20e3]/gu;

function label(html: string): string {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name: string) => ENTITIES[name])
    .replace(SIGNS, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Gives every section heading an id and lists them. Takes sanitized HTML. */
export function outline(html: string): { html: string; items: TocItem[] } {
  const found = [...html.matchAll(HEADING)];
  const items = assignHeadingIds(found.map(([, level, , inner]) => ({ tag: `H${level}`, text: label(inner) })));
  let next = 0;
  return {
    // The sanitizer allows headings no id of their own, so there is none to keep.
    html: html.replace(HEADING, (_, level: string, attributes: string, inner: string) =>
      `<h${level} id="${items[next++].id}"${attributes}>${inner}</h${level}>`),
    items: items.filter((item) => item.text),
  };
}
