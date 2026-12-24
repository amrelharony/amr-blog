"use client";
import { useNow, useZone } from "./When";

/** Today in the reader's own time zone: "Thursday, 24 December". */
export default function Today() {
  const zone = useZone();
  const now = useNow();
  return <span suppressHydrationWarning>{new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: zone }).format(now ?? new Date()).replace(" ", ", ")}</span>;
}
