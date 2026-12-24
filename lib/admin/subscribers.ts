// The people on the newsletter's list: where each one stands, finding them, how the
// list grew, and the email domains that can't sign up. No reading or writing here.
import { csvCell } from "@/lib/csv";
import { utcDay } from "./time";
import type { Point } from "./views";

export interface Person {
  id: string;
  email: string;
  job_title: string | null;
  created_at: string | null;
  confirmed: boolean | null;
  unsubscribed_at: string | null;
  /** "instant": an email for each new article. Anything else: the newsletter, twice a month. */
  frequency: string | null;
}

export type Standing = "on" | "waiting" | "left";
export type Show = Standing | "all";
export type Sort = "newest" | "oldest" | "name";

export const standing = (p: Pick<Person, "confirmed" | "unsubscribed_at">): Standing =>
  p.unsubscribed_at ? "left" : p.confirmed ? "on" : "waiting";
export const isInstant = (p: Pick<Person, "frequency">) => p.frequency === "instant";

export interface Tally { on: number; waiting: number; left: number; all: number; instant: number; digest: number }

/** How many stand where, and how those who get email chose to get it. */
export function tally(people: Person[]): Tally {
  const t: Tally = { on: 0, waiting: 0, left: 0, all: people.length, instant: 0, digest: 0 };
  for (const p of people) {
    const s = standing(p);
    t[s]++;
    if (s === "on") t[isInstant(p) ? "instant" : "digest"]++;
  }
  return t;
}

/** The group to open with: the readers, or whoever there is while there are none. */
export const firstShow = (t: Tally): Show => (t.on ? "on" : t.waiting ? "waiting" : "all");

/** The people in one group whose address or job holds every word typed. */
export function pick(people: Person[], { show, q, sort }: { show: Show; q: string; sort: Sort }): Person[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  // In the group of those who left, the day that matters is the day they did.
  const day = (p: Person) => (show === "left" ? p.unsubscribed_at : p.created_at) ?? "";
  return people
    .filter((p) => (show === "all" || standing(p) === show) && words.every((w) => `${p.email} ${p.job_title ?? ""}`.toLowerCase().includes(w)))
    .sort((a, b) => (sort === "name" ? 0 : day(a).localeCompare(day(b)) * (sort === "newest" ? -1 : 1)) || a.email.localeCompare(b.email));
}

const DAY = 86_400_000;

/**
 * How many people got the newsletter on each of the last days, counted from the day
 * they signed up. Null while the list is too short or too young for a line to say anything.
 */
export function growth(people: Person[], now: number, days = 90): { points: Point[]; joined: number; left: number } | null {
  const rows = people.filter((p) => p.confirmed && p.created_at).map((p) => ({ from: utcDay(Date.parse(p.created_at!)), to: p.unsubscribed_at ? utcDay(Date.parse(p.unsubscribed_at)) : null }));
  const first = utcDay(now - (days - 1) * DAY);
  const joined = rows.filter((r) => r.from >= first);
  if (rows.length < 8 || new Set(joined.map((r) => r.from)).size < 3) return null;
  const points = Array.from({ length: days }, (_, i) => {
    const day = utcDay(now - (days - 1 - i) * DAY);
    return { day, views: rows.filter((r) => r.from <= day && (!r.to || r.to > day)).length };
  });
  return { points, joined: joined.length, left: rows.filter((r) => r.to && r.to >= first).length };
}

export function toCsv(people: Person[]): string {
  return [
    ["email", "job_title", "confirmed", "unsubscribed", "frequency", "created_at"].join(","),
    ...people.map((p) => [p.email, p.job_title || "", !!p.confirmed, !!p.unsubscribed_at, p.frequency || "digest", p.created_at].map(csvCell).join(",")),
  ].join("\r\n");
}

/** "a…@gmail.com": enough to recognise one's own address, too little to give it away. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  return at < 1 ? "…" : `${email[0]}…${email.slice(at)}`;
}

/** Hours before the confirmation can go to the same person again. */
export const ASK_AGAIN_HOURS = 1;
export const askedLately = (at: string | null | undefined, now: number) => !!at && now - Date.parse(at) < ASK_AGAIN_HOURS * 3_600_000;

// ── Blocked email domains ──

/** Where many people have their private address, so that blocking one shuts many out. */
export const BIG_DOMAINS = [
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "msn.com", "yahoo.com", "ymail.com",
  "icloud.com", "me.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "gmx.net", "zoho.com", "yandex.com", "mail.ru", "qq.com",
];
export const isBig = (domain: string) => BIG_DOMAINS.includes(domain) || /^(yahoo|hotmail|outlook|live)\.[a-z]{2,3}(\.[a-z]{2})?$/.test(domain);

/** The bare domain in what was typed or pasted: an address, a link or the domain itself. */
export function readDomain(typed: string, blocked: string[] = []): { domain: string } | { problem: string } {
  const bare = typed.trim().toLowerCase().replace(/^[a-z][a-z0-9+.-]*:\/*/, "").split(/[/?#]/)[0].replace(/^.*@/, "").replace(/:\d+$/, "").replace(/^(www\.)+|\.+$/g, "");
  if (!bare) return { problem: "Type a domain first, such as mailinator.com." };
  let domain = "";
  try {
    domain = new URL(`http://${bare}`).hostname; // letters from other alphabets become their xn-- form, as in the addresses themselves
  } catch { /* said below */ }
  if (domain.length > 253 || !/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,63}|xn--[a-z0-9-]+)$/.test(domain))
    return { problem: `“${typed.trim().slice(0, 60)}” is not a domain. It should look like mailinator.com.` };
  if (blocked.includes(domain)) return { problem: `${domain} is blocked already.` };
  return { domain };
}

export const atDomain = (people: Person[], domain: string) => people.filter((p) => !p.unsubscribed_at && p.email.toLowerCase().endsWith(`@${domain}`)).length;
