import { episodeGuide, episodeId, guideHref, type Guide } from "./episode-guide";
import type { GuideHit } from "./search";

// Keep aliases editorial and predictable. Prefix matching is limited to words,
// so a guest returning in a new conversation keeps a separate destination.
export function guideWords(input: string) {
  return input.normalize("NFKD").toLowerCase()
    .replace(/\p{M}|\u0640/gu, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[٠-٩]/g, n => String(n.charCodeAt(0) - 1632))
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

// Alternate spellings are search terms only. Public names always use the RSS title.
const aliases: Record<number, string> = {
  1: "تماضر صالح",
  2: "شهاب مصطفى",
  3: "أيمن شهاب",
  4: "هيثم زكي",
  5: "أحمد مصلوح",
  6: "Ahmed Fakhri أحمد فخري",
  7: "تامر سامي",
  8: "أحمد أباظة",
  9: "مريم برعي",
  10: "محمد الفقي محمد الفكي",
  11: "أسماء مجدي",
  12: "نور الدين عرفة نورالدين عرفة Nour Eldin Arafa",
  13: "كريم توفيق",
  14: "Bishoy Sawires Bishoi Sawiris بيشوي ساويرس",
  15: "حاتم مأمون",
  16: "إيهاب أنس الوجود",
  17: "محمود غز غوز",
  18: "محمد فتيحة",
  19: "Mohamed Youssef محمد يوسف",
  20: "وائل الديب Wael El Deeb",
  21: "إسلام الطيار",
  22: "أحمد دريع دراع",
  23: "أحمد عبد المنعم عبدالمنعم",
  24: "زوزي سوشوفا",
  25: "محمد السادات سادات",
  26: "حسام زيتون",
  27: "عبير يوسف",
  28: "غريب سعد",
  29: "محمد إسحاق",
  30: "هشام مرتضى",
  31: "Hisham Aboud Hesham Aboud هشام عبود",
};

export const guestKeywords = (number: number) => aliases[number] ?? "";

const caseKeywords = guideWords([
  "payment payments dispute disputes disputed duplicate card review capacity human workload exception rate 60 cases 4 hours",
  "مراجعة المدفوعات مراجعة الدفع نزاعات البطاقات اعتراضات المدفوعات قدرة المراجعة حالات ساعة ساعات 60 حالة 4 استثناءات وقت المراجعة",
].join(" ")).split(" ");

export function searchGuides(input: string, index: readonly Guide[] = episodeGuide): GuideHit[] {
  const query = guideWords(input);
  if (query.length < 2) return [];
  const terms = query.split(" ");
  const matches = (words: string[]) => terms.every(term => words.some(w => w === term || (term.length >= 3 && w.startsWith(term))));
  const scored: { score: number; hit: GuideHit }[] = [];
  if (matches(caseKeywords)) {
    const ar = /\p{Script=Arabic}/u.test(query);
    scored.push({ score: 3, hit: ar
      ? { type: "case", title: "مراجعة المدفوعات في أربع ساعات", detail: "قارن وقت المراجعة عندما تحتاج ١٥ أو ٣٠ حالة من أصل ٦٠ إلى تحقيق إضافي.", lang: "ar", href: "/ar/review-capacity", label: "تمرين مصرفي" }
      : { type: "case", title: "Payment disputes · Human review capacity", detail: "A bank has four hours to review 60 cases. What changes when twice as many need investigation?", lang: "en", href: "/review-capacity", label: "Banking case" }
    });
  }
  for (const guide of index) {
    const name = guideWords(guide.guest);
    const names = guideWords([guide.guest, guestKeywords(guide.number)].join(" ")).split(" ");
    const words = guideWords([guide.topic, guide.role, guide.path, episodeId(guide.number), "podcast"].join(" ")).split(" ");
    if (!matches([...names, ...words])) continue;
    const score = query === name ? 6 : matches(names) ? 5 : query === guideWords(guide.topic) ? 4 : 1;
    scored.push({ score, hit: {
      type: "episode", title: guide.guest + " · " + guide.topic, detail: guide.role + " · " + guide.duration,
      label: "Episode " + guide.number, href: guideHref(guide.number), lang: "en",
    } });
  }
  return scored.sort((a,b) => b.score - a.score).slice(0,5).map(entry => entry.hit);
}
