// What Amr can hold up: one object for each subject the site writes about. The pictures are
// public/amr-motion/things/<name>.webp, twelve frames of the object turning.

export const THINGS = ["card", "phone", "coins", "bank", "chart", "shield", "chip", "chain", "scales", "gears", "king", "globe", "id",
  "rocket", "bulb", "people", "hourglass", "compass", "puzzle", "book"] as const;
export type Thing = (typeof THINGS)[number];

/** The narrow subjects come first, because an article on stablecoins mentions money and banks too. */
const SUBJECTS: [Thing, RegExp][] = [
  ["chain", /\b(blockchains?|crypto\w*|bitcoin|ethereum|stablecoins?|tokeni[sz]\w*|DeFi|web3|NFTs?|CBDCs?|distributed ledgers?)\b/i],
  ["id", /\b(KYC|eKYC|e-KYC|identit(?:y|ies)|onboarding|biometrics?|passports?|know your customer)\b/i],
  ["puzzle", /\b(open banking|open finance|embedded finance|APIs?|integrat\w+|ecosystems?|partner(?:s|ships?)?|platforms?)\b/i],
  ["shield", /\b(secur(?:e|ity)|cyber\w*|fraud\w*|AML|money laundering|risks?|breach\w*|scams?|protect\w*|resilien\w+)\b/i],
  ["scales", /\b(regulat\w+|compliance|laws?|legal|polic(?:y|ies)|ethic\w*|fair(?:ness)?|govern\w+|versus|vs)\b/i],
  ["card", /\b(cards?|payments?|checkout|BNPL|buy now,? pay later|POS|merchants?|instal?lments?)\b/i],
  ["phone", /\b(apps?|mobile|wallets?|super-?apps?|smartphones?|neo-?banks?|UX|user experience)\b/i],
  ["chip", /\b(AI|artificial intelligence|machine learning|LLMs?|GPT\w*|ChatGPT|Claude|Gemini|algorithms?|agentic|chatbots?|chips?|semiconductors?|robot\w*|automat\w+|software|quantum)\b/i],
  ["globe", /\b(global(?:ly)?|worldwide|international|cross-border|remittances?|Egypt(?:ian)?|Africa\w*|MENA|Gulf|Saudi|emerging markets?|financial inclusion)\b/i],
  ["rocket", /\b(start-?ups?|launch\w*|innovat\w+|ventures?|founders?|unicorns?|disrupt\w*|accelerat\w+)\b/i],
  ["king", /\b(strateg\w+|leaders?|leadership|CEOs?|executives?|decisions?|compet\w+|board)\b/i],
  ["compass", /\b(careers?|direction|roadmaps?|visions?|goals?|OKRs?|purpose|mentor\w*|navigat\w+)\b/i],
  ["gears", /\b(agile|scrum|sprints?|kanban|process(?:es)?|operations?|operational|DevOps|deliver(?:y|ing)?|backlog|workflows?|transformation|projects?|efficien\w+)\b/i],
  ["people", /\b(teams?|people|cultur\w+|hir(?:e|ing)|talents?|employees?|customers?|communit(?:y|ies)|collaborat\w+|feedback)\b/i],
  ["chart", /\b(grow(?:th|ing)?|markets?|data|analytics|metrics?|KPIs?|econom\w+|stocks?|inflation|trends?|GDP|forecasts?)\b/i],
  ["bank", /\b(banks?|banking|lenders?|lending|loans?|credit|deposits?|branch(?:es)?|mortgages?)\b/i],
  ["coins", /\b(money|cash|revenues?|profits?|funding|fees?|costs?|pric(?:e|es|ing)|salar(?:y|ies)|invest\w*|savings?|budgets?|wealth)\b/i],
  ["hourglass", /\b(time|deadlines?|speed|waiting|delays?|hours|minutes|productivity|procrastinat\w+)\b/i],
  ["book", /\b(books?|reading|courses?|learn(?:ing)?|educat\w+|certificat\w+|exams?|stud(?:y|ies|ying))\b/i],
  ["bulb", /\b(ideas?|insights?|creativ\w+|imagin\w+|inspir\w+|lessons?|think(?:ing)?)\b/i],
];

/** The object for a title, a sentence or a question, or null if it is about none of them. */
export function thingFor(text: string, not?: Thing | null): Thing | null {
  return SUBJECTS.find(([thing, words]) => thing !== not && words.test(text))?.[0] ?? null;
}
