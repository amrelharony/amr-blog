// Dates in words for the console. The server knows the hour but not where the
// reader is, so every label takes a time zone; components/admin/When.tsx passes
// the browser's own once the page is live.

const DAY = 86_400_000;

const valid = (at: string | number | Date | null | undefined): Date | null => {
  if (at == null || at === "") return null;
  const d = new Date(at);
  return Number.isNaN(d.getTime()) ? null : d;
};

const format = (d: Date, zone: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...o, timeZone: zone }).format(d);

/** "24 Dec 2026" */
export function dateLabel(at: string | number | Date | null | undefined, zone = "UTC"): string {
  const d = valid(at);
  return d ? format(d, zone, { day: "numeric", month: "short", year: "numeric" }) : "No date";
}

/** "Thu 24 Dec, 09:00", with the year when it is not this one. */
export function momentLabel(at: string | number | Date | null | undefined, zone = "UTC", now: number | Date = Date.now()): string {
  const d = valid(at);
  if (!d) return "No date";
  const year = (x: Date) => format(x, zone, { year: "numeric" });
  const day = format(d, zone, { weekday: "short", day: "numeric", month: "short", ...(year(d) === year(new Date(now)) ? {} : { year: "numeric" }) }).replace(",", "");
  return `${day}, ${format(d, zone, { hour: "2-digit", minute: "2-digit" })}`;
}

/** "5 minutes ago", "in 3 days"; from a month away, the date. */
export function agoLabel(at: string | number | Date | null | undefined, now: number | Date = Date.now(), zone = "UTC"): string {
  const d = valid(at);
  if (!d) return "No date";
  const gap = d.getTime() - new Date(now).getTime();
  const size = Math.abs(gap);
  if (size < 60_000) return gap > 0 ? "in a moment" : "just now";
  const [n, unit] = size < 3_600_000 ? [Math.floor(size / 60_000), "minute"]
    : size < DAY ? [Math.floor(size / 3_600_000), "hour"]
      : size < 31 * DAY ? [Math.floor(size / DAY), "day"] : [0, ""];
  if (!unit) return dateLabel(d, zone);
  const words = `${n} ${unit}${n === 1 ? "" : "s"}`;
  return gap > 0 ? `in ${words}` : `${words} ago`;
}

/** The value of a datetime-local field, in the browser's own zone. */
export function toLocalInput(iso: string | null | undefined): string {
  const d = valid(iso);
  return d ? new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "";
}

/** What a datetime-local field says, as an ISO moment. */
export function fromLocalInput(value: string): string | null {
  return valid(value)?.toISOString() ?? null;
}

/** "2026-12-24", in UTC, which is how days are counted in the database. */
export const utcDay = (at: number | Date = Date.now()) => new Date(at).toISOString().slice(0, 10);

/** "23 December", for a day as the database counts them. */
export const dayName = (day: string) => format(new Date(`${day}T00:00:00Z`), "UTC", { day: "numeric", month: "long" });

/** "18 days", "1 day", "1,204 views". */
export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;
