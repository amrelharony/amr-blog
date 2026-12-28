// Fintech Bilinguals: choose the artwork only after the site's director allows a reply.
// Retain no titles, search queries or reader identifiers. Pointers to elements are weak.
import type { Reaction } from "@/components/Mascot";
import type { Signal } from "./signals";
import type { ToolEvent } from "./tools";

const targets = new WeakMap<Signal, Element>();
export function withVisitorTarget(signal: Signal, target: Element): Signal {
  targets.set(signal, target);
  return signal;
}
/** The element that something was told about. */
export const targetOf = (signal: Signal): Element | undefined => targets.get(signal);

/** An article of so many minutes is a long one, and he unrolls it. */
const LONG = 12;
/** Milliseconds between two sheets that he tears off for a copied text. */
const TEARING = 20_000;

// Rotate only alternatives with the same meaning. This state lives for the current page.
const turns = new Map<string, number>();
function vary(name: string, ...options: Reaction[]): Reaction {
  const index = turns.get(name) ?? 0;
  turns.set(name, (index + 1) % options.length);
  return options[index];
}

// Some things are only worth it once, or not again so soon. This too lives for the current page.
const met = new Set<string>();
const once = (key: string) => !met.has(key) && !!met.add(key);
/** He had no time for this, so it may come again. */
export const missed = (pose: Reaction) => { if (pose === "am-robot") met.delete("robot"); };
let torn = -Infinity;

// Directions use physical screen coordinates, independent of the language and host side.
function direct(signal: Signal, host: Element | null, present: boolean): Reaction {
  const target = targets.get(signal);
  if (!host?.isConnected || !target?.isConnected) return "fb-ready";
  const a = host.getBoundingClientRect(), b = target.getBoundingClientRect();
  if (!a.width || !a.height || !b.width || !b.height) return "fb-ready";
  const dx = b.left + b.width * .5 - (a.left + a.width * .5);
  const dy = b.top + b.height * .5 - (a.top + a.height * .42);
  const span = Math.abs(dx);
  if (dy < -100 && dx > 5 && dx < -dy * .32) return "fb-eyes-up";
  if (span < 28 || span < Math.abs(dy) * .32) return "fb-ready";
  if (dy < -span * .45) return dx < 0 ? "fb-point-up-left" : "fb-point-up-right";
  if (dy > span * .45) return dx < 0 ? "fb-point-down-left" : "fb-point-down-right";
  if (present) return dx < 0 ? "fb-present-left" : "fb-present-right";
  return dx < 0 ? "fb-point-left" : "fb-point-right";
}

// Only titles, visible cards and glossary entries come through here. No speech cues change.
function subject(text: string, pose: Reaction): Reaction | undefined {
  if (/[ء-ي]/u.test(text)) {
    const words = text.replace(/[ً-ٟـ]/gu, "");
    if (/إيصال|ايصال|فاتورة|فواتير|تسوية المعاملات/u.test(words)) return "fb-receipt";
    if (/ادخار|إدخار|حساب التوفير|ودائع|وديعة/u.test(words)) return "fb-savings";
    if (/صلاحيات|التحقق من الهوية|كلمة المرور|تسجيل الدخول|حقوق الوصول/u.test(words)) return "fb-access";
    if (/مدفوعات|الدفع|دفع إلكتروني|بطاقة|بطاقات|سداد/u.test(words)) return vary("payments", "am-pay", "fb-payments");
    if (/(?:^|[^ء-ي])(?:ال)?نمو(?:$|[^ء-ي])|التوسع/u.test(words)) return "am-plant";
    if (/امتثال|لوائح|تشريع|قانون/u.test(words)) return "am-scroll";
    if (/الذكاء الاصطناعي|روبوت/u.test(words) && once("robot")) return "am-robot";
    if (/عملة|عملات|نقود|سعر الصرف/u.test(words)) return "am-coin";
    if (/تحليل البيانات|تحليلات|مؤشرات|رسم بياني|الإحصاء/u.test(words)) return "fb-chart";
    if (/بنوك|بنك|مصرفي|مصارف/u.test(words)) return "fb-bank";
    if (/انتظار|تأخير|مدة المعالجة/u.test(words)) return "fb-patience";
  }
  if (/^listen with\s/i.test(text.trim())) return "fb-guest";
  if (/\b(agile at work|rubber duck|agile comics?)\b/i.test(text)) return "fb-duck";
  if (/\b(comic strips?|comics?|cartoons?)\b/i.test(text)) return "fb-laugh";
  if (/\b(receipts?|invoices?|proof of payment|reconciliation)\b/i.test(text)) return "fb-receipt";
  if (/\b(savings?|saving money|piggy bank|budgeting|term deposits?|fixed deposits?)\b/i.test(text)) return "fb-savings";
  if (/\b(access control|permissions?|passwords?|passkeys?|authentication|authorization|logins?|sign[ -]in)\b/i.test(text)) return "fb-access";
  if (/\b(growth|grow|growing|scaling)\b/i.test(text)) return vary("grow", "am-plant", "fb-grow");
  if (/\b(regulations?|regulatory|regulators?|compliance|laws?|legal|legislation|directives?|acts? of \d{4}|(?:ai|markets|services) act)\b/i.test(text)) return "am-scroll";
  if (/\b(AI|LLMs?|GPT)\b/.test(text) || /\b(artificial intelligence|machine learning|robots?|robotics|chatbots?|automation)\b/i.test(text)) {
    // His small colleague comes once.
    if (once("robot")) return "am-robot";
  }
  // Only where nothing else was found: an article on money laundering or stablecoins mentions money too.
  if (["with-coins", "with-bank", "read", "peek"].includes(pose) && /\b(coins?|currency|currencies|exchange rates?|cash|money)\b/i.test(text)) return "am-coin";
  switch (pose) {
    case "with-id": return "fb-access";
    case "with-chart": return "fb-chart";
    case "with-card": return vary("payments", "am-pay", "fb-payments");
    case "with-bank": return "fb-bank";
    case "with-hourglass": return "fb-patience";
    case "with-compass": return "fb-map";
    case "with-book": return "fb-read";
    case "with-bulb": return "fb-clue";
  }
  return undefined;
}

function tool(event: ToolEvent, pose: Reaction): Reaction {
  switch (event.tool) {
    case "archive":
      if (event.count === 2 && pose === "mini") return "fb-two";
      if (pose === "present") return "fb-chart";
      if (pose === "weigh-left" || pose === "weigh-right") return "fb-compare";
      break;
    case "topics":
      return subject(event.topic, pose) ?? (event.friend && pose === "present" ? "fb-two" : pose);
    case "cases":
      if (event.did === "first") return "fb-patience";
      if (event.did === "exception") return "fb-think";
      return pose;
    case "quote":
      if (event.did === "opened") return "fb-quote";
      if (event.did === "saved") return "fb-save";
      if (event.did === "shared") return "fb-sent";
      break;
    case "palette":
      if (event.did === "typing" && pose === "search") return "fb-search";
      if (event.did === "nothing") return "fb-no-results";
      if (event.did === "found") return "fb-clue";
      break;
    case "term":
      return subject(event.name, pose) ?? (pose === "explain" ? "fb-detail" : pose);
    case "library":
      if (event.did === "imported") return "fb-library";
      if (event.did === "exported") return "fb-confirmed";
      break;
    case "pdf":
      if (event.did === "opened") return "fb-pdf";
      if (event.did === "saved") return "fb-save";
      break;
    case "settings":
      if (event.did === "figures") return "fb-chart";
      if (event.did === "voice") return vary("voice", "fb-tune", "fb-listen");
      if (event.did === "sepia") return "fb-coffee";
      if (event.did === "reset") return "fb-easy";
      break;
  }
  return pose;
}

export function visitorReaction(signal: Signal, pose: Reaction, host: Element | null = null): Reaction {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return pose;
  const connection = (window.navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (connection?.saveData || /2g|3g/.test(connection?.effectiveType ?? "")) return pose;

  switch (signal.type) {
    case "theme": return signal.light ? "am-lamp-on" : "am-lamp-off";
    case "arrived":
      if (signal.first && signal.holiday === "festive") return "fb-cheer";
      if (signal.first && signal.holiday === "islamic") return pose;
      if (signal.first && signal.unfinished && signal.path === "/") return "fb-resume";
      if (signal.path.startsWith("/podcast")) return "fb-host";
      if (signal.first) return signal.path === "/" ? "fb-hello" : "fb-come-in";
      if (signal.path.startsWith("/p/")) return subject(signal.title ?? "", pose) ?? (pose !== "read" ? pose : (signal.minutes ?? 0) >= LONG ? "am-scroll" : "fb-read");
      if (pose === "coffee") return "fb-coffee";
      if (pose === "sign") return "fb-library";
      if (pose === "search") return "fb-search";
      if (pose === "memo") return "fb-note";
      if (signal.path === "/" && pose === "night") return "fb-welcome-back";
      break;
    case "podcast-exercise": return "fb-outro";
    case "returned":
      if (signal.away >= 60_000) return "fb-welcome-back";
      break;
    case "idle":
      if (pose === "turned") return "fb-glance";
      if (pose === "folded" || pose === "lean") return "fb-ready";
      if (pose === "coffee") return "fb-coffee";
      break;
    case "looking":
      return subject(signal.about, pose) ?? (pose === "peek" ? direct(signal, host, true) : pose);
    case "pressed":
      if (pose === "microphone") {
        if (/\bpause\b/i.test(signal.label)) return "fb-pause";
        if (/\bresume\b/i.test(signal.label)) return "fb-immersed";
        return "fb-listen";
      }
      if (pose === "present" || pose === "point") return direct(signal, host, pose === "present");
      if (pose === "compare") return "fb-compare";
      if (pose === "lens") return "fb-detail";
      if (pose === "easy") return "fb-easy";
      break;
    case "browsing": return "fb-map";
    case "searching": return "fb-search";
    case "searched":
      if (!signal.hits) return signal.term ? "fb-clue" : "fb-no-results";
      if (signal.hits === 1) return "fb-clue";
      if (signal.hits === 2) return "fb-two";
      // Three thumbs that take turns (visitorArt in public/amr-sprite.js).
      return "approve";
    case "term": return "fb-detail";
    case "selecting": return "fb-detail";
    case "sized": return "fb-reread";
    case "highlighted": return "fb-highlight";
    case "noting": return "fb-note";
    case "noted": return vary("saved-note", "approve", "fb-confirmed");
    case "quoting": return "fb-quote";
    case "saved": return "fb-save";
    case "rereading": return "fb-reread";
    case "focused": return signal.on ? "fb-hush" : "fb-easy";
    case "paced": if (!signal.faster) return "fb-wait"; break;
    case "stuck": return signal.terms.length ? "fb-question" : vary("thinking", "fb-think", "fb-reflect");
    case "halfway": if (pose === "nod") return "fb-halfway"; break;
    case "finished":
      if (pose !== "cheer") break;
      if (signal.ends) return "am-heels";
      // The little tree grows with what was read.
      if (signal.completed === 1) return "am-sprout";
      if (signal.completed === 3) return "am-sapling";
      if (signal.completed >= 5 && (signal.streak >= 3 || signal.completed % 5 === 0)) return "am-plant";
      return once(`bow:${signal.slug}`) ? "am-bow" : "fb-finished";
    case "copied":
      // He tears it off his pad. For the second one so soon it flies to him instead.
      if (signal.what || performance.now() - torn < TEARING) break;
      torn = performance.now();
      return "am-tear";
    case "reacted":
      if (signal.key === "heart") return "fb-love";
      if (signal.key === "clap") return "am-bow";
      if (signal.key === "fire") return "fb-cheer";
      if (signal.key === "bulb") return "fb-clue";
      break;
    case "liked": return vary("like", "fb-thanks", "approve");
    // He looks away from an address, and types along with a comment.
    case "commenting": return signal.field === "email" ? "am-peek" : "am-type";
    case "commented": return "fb-sent";
    case "subscribed": return "am-heels";
    case "hammered": if (pose === "laugh") return "fb-laugh"; break;
    case "tool": return tool(signal.event, pose);
  }
  // Reading, speech, audio, gestures with thrown objects and error handling keep their own state.
  return pose;
}
