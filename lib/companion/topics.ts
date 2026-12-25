// What can be asked of Amr in his window, and what he says to it. No question is typed and
// no answer is made up: each one is written here, or stands somewhere else on the site.
import { community } from "@/lib/community";
import { clip } from "@/lib/reader/passages";

export type Topic =
  /** One of the answers below. */
  | { on: "answer"; id: AnswerId }
  /** The subjects of the glossary, or the terms of one of them. */
  | { on: "terms"; group?: number }
  | { on: "term"; id: string }
  /** Some words of an article, for the terms in them. */
  | { on: "part"; text: string }
  /** A tag of the site. */
  | { on: "subject"; name: string }
  /** The article on the page. */
  | { on: "article"; what: "about" | "points" | "terms" | "next" }
  /** What can be asked anywhere, for someone on an article. */
  | { on: "site" };

export type ChoiceIcon = "book" | "cards" | "idea" | "steps" | "search" | "sound" | "user" | "mail" | "list" | "arrow";
export type Choice = { label: string; icon?: ChoiceIcon } & ({ topic: Topic }
  /** Back to the beginning, an article drawn from his cards, the walk through, or the search of the site. */
  | { does: "start" | "pick" | "walk" | "search" });

export interface Found { slug: string; title: string }

export interface Answer {
  /** The question, in the words of whoever asks. */
  asked: string;
  says: string;
  list?: string[];
  facts?: { name: string; text: string }[];
  links?: { label: string; href: string }[];
  /** Articles that are known already. */
  read?: Found[];
  /** Words to look for articles with. */
  about?: string;
  then?: Choice[];
}

/** What an article page says about itself. */
export interface Page {
  excerpt: string;
  points: string[];
  /** Ids of the terms that are marked in the text. */
  terms: string[];
  next: Found[];
}
export type Glossary = Pick<typeof import("@/lib/reader/terms"), "TERM_GROUPS" | "termById" | "termsIn">;

const LINKS = {
  portfolio: { label: "Amr’s portfolio", href: "https://amrelharony.com/" },
  linkedin: { label: "LinkedIn", href: community.authorLinkedin },
  telegram: { label: "Telegram", href: "https://t.me/Amrmelharony" },
  adplist: { label: "Book a session on ADPList", href: "https://adplist.org/mentors/amr-elharony" },
  speaking: { label: "Panels and talks", href: "https://amrelharony.com/speaking#sessions" },
  podcast: { label: "All episodes", href: "/podcast" },
};

// The facts about Amr come from the knowledge base that the AI answered from until December
// 2026, and from the pages of the site.
const ANSWERS = {
  who: {
    asked: "Who are you?",
    says: "I’m Amr Elharony. I’m a Delivery Lead and Scrum Master in the Data & Analytics Division of Banque Misr in Cairo. I have more than 12 years in banking and fintech and a doctorate in digital transformation, and I wrote “The Bilingual Executive”.",
    links: [LINKS.portfolio],
    then: ["career", "book", "mentoring", "contact"],
  },
  career: {
    asked: "How did your career go?",
    says: "I served as an IT officer in the Egyptian Armed Forces and then worked in IT operations in banking. From there I moved on to project management, to agile delivery and to data. Today I lead the delivery of data products at Banque Misr.",
    then: ["studies", "speaking", "mentoring"],
  },
  studies: {
    asked: "What did you study?",
    says: "I have a bachelor’s degree from Helwan University, an MBA in entrepreneurship and a doctorate in digital transformation. I also hold more than 20 certificates. These are some of them.",
    list: ["PMP and PMI-ACP from PMI", "PSM II and PSPO II from Scrum.org", "SAFe 6 Agilist", "CDMP from DAMA, for data management", "CEDF from Frankfurt School, for digital finance"],
    then: ["career", "mentoring", "contact"],
  },
  book: {
    asked: "What are your books about?",
    says: "“The Bilingual Executive” is about leaders who speak both business and technology. I wrote it for people who work between the two, such as product managers, tech leads and delivery managers. There are also comics about agile work.",
    links: [
      { label: "The Bilingual Executive series", href: "https://bilingualexecutive.amrelharony.com/" },
      { label: "Agile at Work comics", href: "https://agile.amrelharony.com/book" },
      { label: "All books and comics", href: community.books },
    ],
    then: ["who", "podcast", "speaking"],
  },
  mentoring: {
    asked: "Can you mentor me?",
    says: "Yes. I mentor for free on ADPList, in video calls of 30 to 45 minutes. We take one or two things that you are working on, such as a change of career, a job in fintech, agile work, certificates or an interview.",
    links: [LINKS.adplist],
    then: ["career", "studies", "contact"],
  },
  speaking: {
    asked: "Do you speak at events?",
    says: "Yes. I have spoken at more than nine conferences on fintech, agile leadership and digital transformation, among them Seamless North Africa, the Africa FinTech Forum, DevOpsDays Cairo and Techne Summit. To invite me, write to me on LinkedIn.",
    links: [LINKS.speaking, LINKS.linkedin],
    then: ["podcast", "contact"],
  },
  contact: {
    asked: "How can I reach you?",
    says: "Write to me on LinkedIn or Telegram. For a talk about your career, book a mentoring session on ADPList.",
    links: [LINKS.linkedin, LINKS.telegram, LINKS.adplist],
    then: ["mentoring", "speaking", "who"],
  },
  podcast: {
    asked: "Which podcast episode should I start with?",
    says: "Start with one of these two. Bishoy Sawiris explains how inconsistent records affect predictions, and how a data team can show that fixing them is worth it. Mariam Borai looks at pay as a risk officer does.",
    links: [
      { label: "Watch with Bishoy Sawiris", href: "https://www.youtube.com/watch?v=JE3kBQcxmuQ" },
      { label: "Watch with Mariam Borai", href: "https://www.youtube.com/watch?v=OiFMbtWgm9Q" },
      LINKS.podcast,
    ],
    then: ["who", "book"],
  },
  review: {
    asked: "How do I plan review time when some cases take longer?",
    says: "Count minutes and not cases. Here each first check takes 3 minutes, and an exception takes 8 more. When one case in four is an exception, that is 5 minutes a case on average, and 4 hours are enough for 48 cases. When it is every second one, it is 7 minutes, and they are enough for 34.",
    links: [{ label: "Try your own numbers", href: "https://amrelharony.com/agentic-banking#review-time" }],
    then: ["podcast", "mentoring"],
  },
} satisfies Record<string, { asked: string; says: string; list?: string[]; links?: Answer["links"]; then: string[] }>;
export type AnswerId = keyof typeof ANSWERS;
export const ANSWER_IDS = Object.keys(ANSWERS) as AnswerId[];

const AGAIN: Choice = { label: "Something else", does: "start" };
const ask = (id: AnswerId, icon?: ChoiceIcon): Choice => ({ label: ANSWERS[id].asked, icon, topic: { on: "answer", id } });
const ELSE = "Ask about something else";
const TERMS: Choice = { label: "What does a term mean?", icon: "idea", topic: { on: "terms" } };

/** What anyone can ask. `pick`: he is on the page, so he can draw a card. */
export function siteChoices(pick: boolean): Choice[] {
  return [
    ...(pick ? [{ label: "Pick an article for me", icon: "cards", does: "pick" } as const] : []),
    { label: "Search the articles", icon: "search", does: "search" },
    TERMS,
    ask("podcast", "sound"),
    ask("who", "user"),
    ask("contact", "mail"),
  ];
}

const ARTICLE = { about: "What’s this article about?", points: "What are the key points?", terms: "Which terms does it use?", next: "What should I read next?" };
/** What can be asked about the article on the page. Only what it has an answer for. */
export function articleChoices(page: Page): Choice[] {
  const about = (what: keyof typeof ARTICLE, icon: ChoiceIcon): Choice => ({ label: ARTICLE[what], icon, topic: { on: "article", what } });
  return [
    ...(page.excerpt ? [about("about", "book")] : []),
    ...(page.points.length ? [about("points", "list")] : []),
    { label: "Walk me through it", icon: "steps", does: "walk" },
    ...(page.terms.length ? [about("terms", "idea")] : []),
    ...(page.next.length ? [about("next", "arrow")] : []),
    { label: ELSE, icon: "user", topic: { on: "site" } },
  ];
}

const NAMES = new Intl.ListFormat("en-GB");
/** “KYC” and “AML”, for a sentence. */
export const named = (names: string[]) => NAMES.format(names.slice(0, 3).map((name) => `“${name}”`));
export const NEEDS_GLOSSARY = (topic: Topic) => topic.on !== "answer" && topic.on !== "site" && !(topic.on === "article" && topic.what !== "terms");

/** The answer to a topic, or null if there is none. `glossary` may be missing where it isn't needed. */
export function answerTo(topic: Topic, page: Page, glossary: Glossary | null, pick: boolean): Answer | null {
  const chips = (terms: { id: string; name: string }[]): Choice[] => terms.map(({ id, name }) => ({ label: name, topic: { on: "term", id } }));
  switch (topic.on) {
    case "answer": {
      const { then, ...answer }: { asked: string; says: string; then: string[] } = ANSWERS[topic.id];
      return { ...answer, then: [...(then as AnswerId[]).map((id) => ask(id)), AGAIN] };
    }
    case "site":
      return { asked: ELSE, says: "What would you like to know?", then: siteChoices(pick) };
    case "article": {
      const asked = ARTICLE[topic.what], then = articleChoices(page), others = then.filter(({ label }) => label !== asked);
      if (others.length === then.length) return null;
      if (topic.what === "about") return { asked, says: page.excerpt, then: others };
      if (topic.what === "points" && page.points.length === 1) return { asked, says: page.points[0], then: others };
      if (topic.what === "points") return { asked, says: "It comes down to these.", list: page.points, then: others };
      if (topic.what === "next") return { asked, says: "These go well with it.", read: page.next, then: others };
      const terms = page.terms.flatMap((id) => glossary?.termById.get(id) ?? []);
      return terms.length ? { asked, says: "Which one shall I explain?", then: [...chips(terms), AGAIN] } : null;
    }
    case "terms": {
      if (!glossary) return null;
      const group = glossary.TERM_GROUPS[topic.group ?? -1];
      if (group) return { asked: group.name, says: "Which one shall I explain?", then: [...chips(group.terms), { label: "Other subjects", topic: { on: "terms" } }, AGAIN] };
      return {
        asked: TERMS.label, says: "I can explain these in the words of business and of technology. Which subject is it from?",
        then: [...glossary.TERM_GROUPS.map(({ name }, group): Choice => ({ label: name, topic: { on: "terms", group } })), AGAIN],
      };
    }
    case "term": {
      const term = glossary?.termById.get(topic.id);
      if (!term) return null;
      const group = glossary!.TERM_GROUPS.findIndex(({ terms }) => terms.includes(term)), { terms } = glossary!.TERM_GROUPS[group];
      const at = terms.indexOf(term), others = [1, 2].map((step) => terms[(at + step) % terms.length]);
      return {
        asked: `What does ${named([term.name])} mean?`, says: term.business, facts: [{ name: "In technology", text: term.technology }], about: term.name,
        then: [...chips(others), { label: "More terms", topic: { on: "terms", group } }, AGAIN],
      };
    }
    case "part": {
      const terms = glossary?.termsIn(topic.text) ?? [];
      if (!terms.length) return null;
      const told = terms.slice(0, 3);
      return {
        asked: `Can you explain this part? “${clip(topic.text, 140)}”`, says: told.length === 1 ? "This is the term to know in it." : "These are the terms to know in it.",
        facts: told.map(({ name, business }) => ({ name, text: business })),
        then: [...told.map(({ id, name }): Choice => ({ label: `More on ${name}`, topic: { on: "term", id } })), ...chips(terms.slice(3, 6)), AGAIN],
      };
    }
    case "subject": {
      const name = topic.name, [term] = glossary?.termsIn(name, true) ?? [];
      const same = term?.words.some((word) => word.toLowerCase() === name.toLowerCase());
      return {
        asked: `What should I know about ${name}?`,
        says: same ? term.business : "It is one of the topics I write about most.",
        ...(same && { facts: [{ name: "In technology", text: term.technology }] }),
        about: name, links: [{ label: `Everything about ${name}`, href: `/tag/${encodeURIComponent(name)}` }], then: siteChoices(pick),
      };
    }
  }
}

/**
 * Whether an article that the search found for `about` has it in the words that came along.
 * The search goes by the stems of words, so for “DeFi” it brings what is about defying too.
 */
export function mentions(article: { title: string; excerpt: string; snippet: string; tags: string[] }, about: string, glossary: Glossary): boolean {
  const text = [article.title, article.excerpt, article.snippet, ...article.tags].join("\n");
  const term = glossary.termsIn(about, true).find(({ name }) => name === about);
  return term ? glossary.termsIn(text).includes(term) || article.tags.some((tag) => glossary.termsIn(tag, true).includes(term))
    : text.toLowerCase().includes(about.toLowerCase());
}

/** What he says of an answer, from its beginning. */
export const spokenOf = ({ says, list = [], facts = [] }: Answer) => [says, ...list, ...facts.map(({ name, text }) => `${name}. ${text}`)].join("\n");
