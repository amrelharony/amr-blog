// Shared formatting helpers — server-safe ports of the originals in Js/blog-core.js

/** HTML-escape (server-safe; mirrors B.esc / B.xmlEsc). */
export function esc(s: string | null | undefined): string {
  return (s ?? "")
    // Strip XML-1.0-illegal C0 control chars (keep tab/LF/CR) so a stray byte in a
    // title/excerpt can't make the RSS/Atom feed un-parseable; harmless for HTML.
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Safe ISO-8601 timestamp for a <time dateTime>; undefined when the date is invalid. */
export function isoDate(d: string | number | Date): string | undefined {
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

/** "N min read" from raw text (B.readingTime). */
export function readingTime(text: string | null | undefined): string {
  const w = (text ?? "").split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.ceil(w / 200))} min read`;
}

/**
 * Human date, e.g. "January 5, 2026" (B.fmtDate). The same day everywhere: a list drawn in
 * the browser must not disagree with the article's own page. `local` is for moments of the
 * person looking, such as when they last read something.
 */
export function fmtDate(d: string | number | Date, local = false): string {
  try {
    const date = new Date(d);
    if (isNaN(date.getTime())) return "Unknown date";
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: local ? undefined : "UTC",
    });
  } catch {
    return "Unknown date";
  }
}

/** URL slug from a string (B.slugify). */
export function slugify(str: string | null | undefined): string {
  return (str ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .slice(0, 80)
    // Trim edge dashes AFTER the length cap so a cut that lands on a '-' doesn't leave a
    // trailing dash (e.g. an ~80-char title).
    .replace(/^-+|-+$/g, "");
}
