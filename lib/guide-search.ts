import { episodeGuide, episodeId, guideHref } from "./episode-guide";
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

const aliases: Record<number, string> = {
  6: "Ahmed Fakhri أحمد فخري",
  14: "Bishoy Sawires Bishoi Sawiris بيشوي ساويرس",
  19: "Mohamed Youssef محمد يوسف",
  31: "Hisham Aboud Hesham Aboud هشام عبود",
};

const caseKeywords = guideWords([
  "payment payments dispute disputes disputed duplicate card review capacity human workload exception rate 60 cases 4 hours",
  "مراجعة المدفوعات مراجعة الدفع نزاعات البطاقات اعتراضات المدفوعات قدرة المراجعة حالات ساعة ساعات 60 حالة 4 استثناءات وقت المراجعة",
].join(" ")).split(" ");

export function searchGuides(input: string): GuideHit[] {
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
  for (const guide of episodeGuide) {
    const name = guideWords(guide.guest);
    const names = guideWords([guide.guest, aliases[guide.number]].join(" ")).split(" ");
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
