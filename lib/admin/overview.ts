// What the overview says in words.
import type { Check } from "./health";
import { count } from "./time";
import type { Period } from "./views";
import type { Tone } from "@/components/admin/kit";
import type { IconName } from "@/components/admin/Icon";

export interface Todo {
  id: string;
  tone: Exclude<Tone, "off">;
  icon?: IconName;
  says: string;
  why?: string;
  href: string;
  label: string;
}

export interface Work {
  live: number;
  drafts: number;
  scheduled: number;
  /** Hidden, until they are approved or thrown out. */
  commentsWaiting: number;
  /** From the last two weeks, live and without a word back. */
  unanswered: number;
  uncategorised: number;
  incomplete: number;
}

/** Everything that wants a decision or a repair, the most pressing first. */
export function todos(work: Work, checks: Check[]): Todo[] {
  const out: Todo[] = [];
  for (const c of checks) {
    if ((c.verdict !== "bad" && c.verdict !== "warn") || c.because) continue;
    const inside = c.link && !c.link.external ? c.link : null;
    out.push({ id: c.id, tone: c.verdict, says: `${c.title}: ${c.says.charAt(0).toLowerCase()}${c.says.slice(1)}`, href: inside?.href ?? `/admin/health#${c.id}`, label: inside?.label ?? (c.fix ? "What to do" : "See the details") });
  }
  if (work.commentsWaiting) out.push({ id: "comments", tone: "info", icon: "comments", says: `${count(work.commentsWaiting, "comment")} ${work.commentsWaiting === 1 ? "is" : "are"} hidden until you decide.`, href: "/admin/comments?show=pending", label: "Decide" });
  if (work.unanswered) out.push({ id: "answers", tone: "info", icon: "reply", says: `${count(work.unanswered, "new comment")} ${work.unanswered === 1 ? "has" : "have"} no answer from you.`, why: "From the last two weeks.", href: "/admin/comments?show=approved", label: "Read them" });
  if (work.uncategorised) out.push({ id: "categories", tone: "info", icon: "folder", says: `${count(work.uncategorised, "live article")} ${work.uncategorised === 1 ? "has" : "have"} no category.`, why: "They are missing from the category pages.", href: "/admin/articles?status=live&needs=category", label: "Sort them" });
  if (work.incomplete) out.push({ id: "incomplete", tone: "info", icon: "tag", says: `${count(work.incomplete, "live article")} ${work.incomplete === 1 ? "lacks" : "lack"} an excerpt, a summary or tags.`, href: "/admin/articles?status=live&needs=details", label: "Complete them" });
  const rank = { bad: 0, warn: 1, info: 2, ok: 3 };
  return out.sort((a, b) => rank[a.tone] - rank[b.tone]);
}

/** One sentence on the visits, with the comparison only where it is fair. */
export function visitsSay(p: Period): { share: number | null; note: string } {
  const lost = p.gaps.reduce((n, g) => n + g.days, 0);
  if (!p.before || p.beforePerDay == null) return { share: null, note: "There is nothing earlier to compare with yet." };
  if (lost > p.days / 2 || p.beforeMissing > p.days / 2) return { share: null, note: `${lost > p.days / 2 ? "These days" : "The days before"} were not counted for the most part, so there is no fair comparison.` };
  const share = p.beforePerDay ? (p.perDay - p.beforePerDay) / p.beforePerDay : null;
  const left = lost + p.beforeMissing;
  return { share, note: left ? `Compared per counted day, leaving out ${count(left, "day")} without counting.` : `Compared with the ${p.days} days before.` };
}

/** The sentence under the date at the top of the overview. */
export function briefing(work: Work, yesterday: number | null, todo: number): string {
  const parts = [
    yesterday != null && `${count(yesterday, "visit")} yesterday`,
    `${count(work.live, "article")} live`,
    work.scheduled ? `${work.scheduled} scheduled` : work.drafts ? count(work.drafts, "draft") : null,
  ].filter(Boolean);
  const things = todo === 0 ? "Nothing needs you right now." : todo === 1 ? "One thing needs you." : `${todo} things need you.`;
  return `${parts.join(", ")}. ${things}`;
}
