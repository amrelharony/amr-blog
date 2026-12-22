// Chooses drawings for the inside of an article: which sections get one, and which of
// the site's figures says something about what the section says.
import { isSolid, motifFor, MOTIFS, type Motif } from "@/lib/engraving";

/** Words that call for a figure, as beginnings of words unless marked otherwise. */
const SUBJECTS: Partial<Record<Motif, string>> = {
  chip: "chip semiconductor processor microprocessor silicon transistor hardware gpu cpu nvidia tsmc intel$ computer algorithm software robot artificial machine.learning ai$",
  coins: "money profit revenue cash cost salar wage fee$ fees$ dollar billion million wealth earning income dividend saving inflation tax$ taxes$ budget",
  cards: "credit card$ cards$ payment wallet visa mastercard paypal checkout fintech bank$ banks$ banking loyalty rewards",
  chain: "supply.chain blockchain bitcoin crypto ethereum supplier depend link$ links$ interconnect",
  globe: "global world international countr nation geopolit trade$ tariff export import overseas europe asia china africa india foreign border",
  chart: "growth market sales trend statistic forecast economy economic stock$ stocks$ share.price valuation investor performance demand",
  skyline: "city cities urban real.estate property office headquarter housing building store$ stores$ mall$",
  vault: "secur safe$ safety protect privacy fraud theft hack password encrypt breach surveillance trust$",
  target: "goal target focus$ focused objective audience customer consumer segment niche precis priorit strateg",
  hourglass: "time$ deadline wait patien delay hour$ hours$ decade century history year$ schedule urgen",
  gears: "process operation manufactur factory production efficien engineer mechan automat workflow system$ systems$",
  bridge: "bridge partner merger acqui alliance relationship connect rapport gap$ transition deal$",
  climb: "climb career success ambition achiev promotion mountain persist persever overcom challenge journey entrepreneur",
  balloon: "launch dream hype bubble soar rise$ rising startup start-up vision$ inspir optimis",
  cradle: "impact influence persua consequence momentum ripple reaction cause$ psycholog behavior behaviour",
  dominoes: "crisis collapse fall$ fallout fail decline bankrupt downfall setback recession scandal lawsuit chain.reaction",
  pawns: "compet rival leader team$ teams$ chess battle war$ wars$ power$ command author boss manager executive ceo opponent takeover",
  colonnade: "law$ laws$ legal regulat govern court politic congress policy policies antitrust institution compliance senate",
  turbine: "energy electric climate sustainab renewable wind$ green$ carbon environment batter solar",
  pipes: "oil$ gas$ pipeline infrastructure network plumbing distribution logistic traffic internet data$",
  cubes: "product module block$ blocks$ component platform package lego design bundle feature",
  helix: "health medic drug$ drugs$ biotech gene$ genes$ genetic dna pharma vaccine hospital disease evolution brain",
  gyro: "balance stabil navigat gps$ compass direction steer pilot flight aircraft boeing airline satellite space$ rocket",
  spring: "resilien bounce flexib pressure stress tension stretch adapt burnout emotion",
  weave: "culture fabric collaborat communit divers integrat social$ textile fashion cloth brand",
  crystal: "transparen clarity luxury diamond quality premium jewel precious authentic honest",
  bloom: "coffee food restaurant grow$ nurtur natur organic wellbeing well-being mindful agricultur farm egg beauty",
  knot: "complex dilemma problem conflict complicat difficult negotiat trap paradox confus struggle",
  peel: "reveal hidden behind secret uncover layer myth mystery truth",
  mobius: "cycle loop endless recurring subscription repeat renewal streaming",
  funnel: "funnel conversion advertis marketing campaign lead$ leads$ recruit hiring",
  stair: "step$ steps$ stage$ stages$ level$ levels$ gradual incremental milestone",
  talk: "conversation communicat speak voice$ listen feedback question speech tone$ word$ words$ language interview storytelling",
  letter: "email e-mail inbox newsletter letter$ mail$ message messaging",
  lens: "research discover investigat analy examin search google insight evidence scien observ camera",
  shelf: "learn lesson book$ books$ knowledge educat study school universit read$ reading skill$ skills$ training",
  carton: "deliver shipping amazon warehouse parcel ecommerce e-commerce inventory retail walmart",
};

/** Signs that say the same. Most headings end in one or two. */
const SIGNS: Partial<Record<Motif, string>> = {
  chip: "💻🤖📱📲💾🔌", coins: "💰💸💵🤑🪙", cards: "💳🏦🎁", chain: "🔗⛓", globe: "🌍🌎🌏🌐✈", chart: "📈📊📉", skyline: "🏢🏙🏗🏠",
  vault: "🔒🔐🛡🔑🗝", target: "🎯", hourglass: "⏳⌛⏰🕰⏱", gears: "⚙🛠🔧🔩🏭", bridge: "🤝🌉", climb: "🧗🏔⛰🏆🏅", balloon: "🚀🎈💭🌟",
  cradle: "🌊💥", dominoes: "🔥💣🚨", pawns: "♟👑🥊⚔💪", colonnade: "🏛⚖📜", turbine: "🔋⚡🌬🌞", pipes: "🛢⛽📡", cubes: "🧩🧱",
  helix: "🧬💊🏥🧠🧪", gyro: "🧭🛰🚁🌌", spring: "🧘😤", weave: "👥🧵👫🎭", crystal: "💎✨", bloom: "🌱🌿☕🍔🍽🌸", knot: "🤔🪢🤯",
  peel: "🎩👀🕵", mobius: "🔄🔁♻", stair: "🪜🐢", talk: "💬🗣📢🎤", letter: "✉💌📧📮", lens: "🔍🔎🔬👓", shelf: "📚📖🎓📘", carton: "📦🚚🛒🛍",
};

const PATTERNS = (Object.entries(SUBJECTS) as [Motif, string][]).map(([figure, words]) => [
  figure,
  new RegExp(`\\b(?:${words.split(" ").map((w) => w.replaceAll(".", "[ -]").replace(/\$$/, "\\b")).join("|")})`, "gi"),
  [...SIGNS[figure] ?? ""],
] as const);

/** Sections that wrap up instead of saying something new. */
const CLOSING = /^\W*introduction|takeaway|conclusion|final thought|wrap|summary|about (?:the|section)|what'?s your|faq|sources|references/i;
/** Words of text between two drawings, so that pictures stay the exception. */
const APART = 130;
const MOST = 5;

const plain = (html: string) => html.replace(/<[^>]*>/g, " ");

/** The figure not used yet that says most about a section, if one says anything. */
function suits(heading: string, text: string, used: ReadonlySet<Motif>): Motif | null {
  const words = text.split(/\s+/).length;
  let best: Motif | null = null, most = 1;
  for (const [figure, pattern, signs] of PATTERNS) {
    if (used.has(figure)) continue;
    // The heading names the subject. In the text a word has to come back to count for much.
    const score = 5 * (plain(heading).match(pattern)?.length ?? 0) + 3 * signs.filter((s) => heading.includes(s)).length + (text.match(pattern)?.length ?? 0) / Math.sqrt(words / 60);
    if (score > most) [best, most] = [figure, score];
  }
  return best;
}

/**
 * Marks where drawings go in an article's HTML, with an empty element that
 * components/Vignettes.tsx fills in the browser. `slug` decides nothing but which
 * figure is already at the top of the page. No figure comes twice.
 */
export function illustrate(html: string, slug: string): string {
  const parts = html.split(/(?=<h2[\s>])/);
  const used = new Set<Motif>([motifFor(null, slug)]);
  let since = 0;
  return parts.map((part) => {
    const heading = /^<h2[^>]*>([\s\S]*?)<\/h2>/.exec(part);
    const text = plain(heading ? part.slice(heading[0].length) : part);
    const words = text.split(/\s+/).length;
    const before = since;
    since += words;
    // One more than the figure at the top.
    if (!heading || words < 25 || used.size > MOST || (used.size > 1 && before < APART) || CLOSING.test(plain(heading[1]))) return part;
    const best = suits(heading[1], text, used);
    if (!best) return part;
    used.add(best);
    since = words;
    return `<div class="fb-vignette" data-figure="${best}" aria-hidden="true"></div>${part}`;
  }).join("");
}

/**
 * A figure for the start of an article and for each of its sections, none of them twice.
 * Takes what `illustrate` returns, and keeps the figures it chose.
 */
export function figures(html: string, slug: string): Motif[] {
  const parts = html.split(/(?=<div class="fb-vignette")|(?<!<\/div>)(?=<h2[\s>])/).map((part) => ({
    chosen: /^<div class="fb-vignette" data-figure="([a-z]+)"/.exec(part)?.[1] as Motif | undefined,
    heading: /<h2[^>]*>([\s\S]*?)<\/h2>/.exec(part)?.[1] ?? "",
    text: plain(part),
  }));
  if (/^\s*<(?:div class="fb-vignette"|h2)/.test(html)) parts.unshift({ chosen: undefined, heading: "", text: "" });
  const top = motifFor(null, slug);
  const used = new Set<Motif>([top, ...parts.flatMap(({ chosen }) => chosen ?? [])]);
  const spare = MOTIFS.filter(isSolid);
  let next = [...slug].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7) % spare.length;
  return parts.map(({ chosen, heading, text }, i) => {
    if (!i) return isSolid(top) ? top : chosen ?? "peel";
    let figure = chosen ?? suits(heading, text, used);
    // A step that shares no factor with the number of figures meets each of them once.
    for (let tries = 0; !figure && tries < spare.length; tries++) {
      next = (next + 7) % spare.length;
      if (!used.has(spare[next])) figure = spare[next];
    }
    used.add(figure ??= spare[next]);
    return figure;
  });
}
