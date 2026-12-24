"use client";
import { useSyncExternalStore } from "react";
import { agoLabel, dateLabel, momentLabel } from "@/lib/admin/time";

const never = () => () => {};
const everyMinute = (tick: () => void) => {
  const t = setInterval(tick, 30_000);
  return () => clearInterval(t);
};
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
const minute = () => Math.floor(Date.now() / 60_000);

/** The reader's own time zone; UTC until the page is live. */
export const useZone = () => useSyncExternalStore(never, zone, () => "UTC");
/** The time, to the minute; null until the page is live. */
export const useNow = () => {
  const m = useSyncExternalStore(everyMinute, minute, () => null);
  return m == null ? null : m * 60_000 + 59_999;
};

/**
 * A moment in the reader's own time zone. `ago` says how long ago or how soon,
 * `date` the day, `moment` the day and the hour. Hovering gives the exact time.
 */
export default function When({ at, as = "date" }: { at: string | null | undefined; as?: "ago" | "date" | "moment" }) {
  const tz = useZone();
  const now = useNow();
  if (!at) return null;
  const exact = momentLabel(at, tz, 0);
  return (
    <time dateTime={at} title={exact} className="num">
      {as === "moment" ? momentLabel(at, tz, now ?? at.length) : as === "ago" && now ? agoLabel(at, now, tz) : dateLabel(at, tz)}
    </time>
  );
}
