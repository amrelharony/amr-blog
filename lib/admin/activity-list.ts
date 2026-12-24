// The activity log as days and lines, and its filters in words. What each row says is
// in activity-words.ts; reading the rows is in lib/queries/activity.ts.
import { describeActivity, type LogRow } from "./activity-words";

const DAY = 86_400_000;

export interface Entry extends LogRow { id: string; created_at: string }

/* ── Days in the reader's own time zone ── */

export function isZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** "2026-12-24", the day it is in `zone`. */
export const dayIn = (at: string | number, zone = "UTC") =>
  new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(at));

/** How far `zone` is ahead of UTC at a moment, in milliseconds. */
function ahead(at: number, zone: string): number {
  const part = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })
    .formatToParts(at).map((p) => [p.type, Number(p.value)]));
  return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute, part.second) - Math.floor(at / 1000) * 1000;
}

/** The moment a day begins in `zone`. Twice, because the clocks may change that very night. */
export function dayStart(day: string, zone = "UTC"): string {
  const midnight = Date.parse(`${day}T00:00:00Z`);
  const near = midnight - ahead(midnight, zone);
  return new Date(midnight - ahead(near, zone)).toISOString();
}

/** `n` days after `day`, or before it. */
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

/** "Today", "Yesterday", "Tue 22 Dec", with the year when it is not this one. */
export function dayTitle(day: string, today: string | null): string {
  if (today && day === today) return "Today";
  if (today && day === addDays(today, -1)) return "Yesterday";
  const year = today && day.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" as const };
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", ...year, timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`)).replace(",", "");
}

/* ── Lines ── */

export interface Line {
  /** The newest of the changes. */
  row: Entry;
  /** How many changes the line stands for. */
  times: number;
  /** When the first of them was made. */
  since: string;
}
export interface LogDay { day: string; lines: Line[]; changes: number }

/** Saving the same article again within this time is one piece of work. */
export const FOLD_MS = 45 * 60_000;

// "3 comment(s)" and "Published 4." name no particular thing: two of those are two changes.
const thing = (r: Entry) => (r.action === "bulk" ? null : r.entity_id ?? (r.summary && !/^\d+ /.test(r.summary) ? r.summary : null));

/** Rows, newest first, as days and lines. The same change to the same thing, soon after, is one line. */
export function logDays(rows: Entry[], zone = "UTC"): LogDay[] {
  const days: LogDay[] = [];
  for (const row of rows) {
    const day = dayIn(row.created_at, zone);
    let own = days[days.length - 1];
    if (own?.day !== day) days.push(own = { day, lines: [], changes: 0 });
    own.changes++;
    const same = thing(row) && own.lines.find((l) => l.row.action === row.action && l.row.entity_type === row.entity_type && thing(l.row) === thing(row)
      && Date.parse(l.since) - Date.parse(row.created_at) <= FOLD_MS);
    if (same) {
      same.times++;
      same.since = row.created_at;
    } else own.lines.push({ row, times: 1, since: row.created_at });
  }
  return days;
}

/** The sentence of a row in three parts, so that the name in it can be a link. */
export function sentence(row: LogRow): { before: string; name: string; after: string } {
  const { says } = describeActivity(row);
  const note = row.summary?.trim();
  const at = note && (row.entity_type === "article" || row.entity_type === "thought") && row.action !== "bulk" ? says.indexOf(note) : -1;
  return at < 0 ? { before: says, name: "", after: "" } : { before: says.slice(0, at), name: note!, after: says.slice(at + note!.length) };
}

/** Where the thing a row is about can be opened, if it still exists. */
export function placeOf(row: LogRow, alive: ReadonlySet<string>): string | null {
  if (!row.entity_id || !alive.has(row.entity_id)) return null;
  return row.entity_type === "article" ? `/admin/write/${row.entity_id}` : row.entity_type === "thought" ? "/admin/thoughts" : null;
}

/* ── Filters in words ── */

const ACTIONS: Record<string, string> = {
  publish: "Published", update: "Updated", schedule: "Scheduled", draft: "Saved as a draft", unpublish: "Took offline", restore: "Went back to an earlier version",
  delete: "Deleted", bulk: "Changed several at once", approved: "Approved", pending: "Put back in the queue", spam: "Marked as spam", reply: "Replied",
  pin: "Pinned", unpin: "Unpinned", send: "Sent", test: "Sent a test", unsubscribe: "Unsubscribed", block: "Blocked", unblock: "Unblocked",
};
const KINDS: Record<string, string> = { article: "Articles", thought: "Thoughts", comment: "Comments", subscriber: "Subscribers", newsletter: "Newsletter", domain: "Email domains" };

const spoken = (word: string) => word.charAt(0).toUpperCase() + word.slice(1).replace(/[_-]/g, " ");
export const actionWords = (action: string) => ACTIONS[action] ?? spoken(action);
export const kindWords = (kind: string) => KINDS[kind] ?? spoken(kind);

/** What a list of choices offers: the values in the log, in the order above, with the chosen one always among them. */
export function choices(found: string[], chosen: string, of: "action" | "kind"): { value: string; label: string }[] {
  const order = Object.keys(of === "action" ? ACTIONS : KINDS), place = (v: string) => (order.includes(v) ? order.indexOf(v) : order.length);
  return [...new Set(chosen ? [...found, chosen] : found)].sort((a, b) => place(a) - place(b) || a.localeCompare(b))
    .map((value) => ({ value, label: of === "action" ? actionWords(value) : kindWords(value) }));
}

export type Quick = "today" | "7" | "30" | "any" | "days";
const BACK = { today: 0, "7": 6, "30": 29 };

/** The first day of a quick range; the last is always today, so it needs no saying. */
export const quickFrom = (q: "today" | "7" | "30", today: string) => addDays(today, -BACK[q]);

/** Which quick range the days in the address are, if any. */
export function quickOf(f: { from: string; to: string }, today: string | null): Quick {
  if (!f.from && !f.to) return "any";
  if (!today || (f.to && f.to !== today)) return "days";
  return (["today", "7", "30"] as const).find((q) => f.from === quickFrom(q, today)) ?? "days";
}
