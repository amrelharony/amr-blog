"use client";

import { useEffect, useRef, useState } from "react";

/** Read optional live data once as a reader approaches its cached fallback. */
export function useNearSection<T>(read: (signal: AbortSignal) => Promise<T>) {
  const target = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState<T>();

  useEffect(() => {
    const abort = new AbortController();
    function load() {
      read(abort.signal).then(data => {
        if (!abort.signal.aborted) setValue(data);
      }).catch(() => { /* Offline or unavailable. Keep the server-rendered fallback. */ });
    }
    if (!target.current || !("IntersectionObserver" in window)) {
      load();
      return () => abort.abort();
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        load();
      }
    }, { rootMargin: "1200px 0px" });
    observer.observe(target.current);
    return () => {
      observer.disconnect();
      abort.abort();
    };
  }, [read]);

  return [target, value] as const;
}
