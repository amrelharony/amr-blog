"use client";
import { useEffect } from "react";
import { getMode, resolveLight, applyTheme, setMode } from "@/lib/theme";

export default function ThemeManager() {
  useEffect(() => {
    const system = window.matchMedia("(prefers-color-scheme: light)");
    const sync = () => {
      // Respect reading preferences until the visitor leaves the article or
      // deliberately changes the site theme.
      if (!document.documentElement.dataset.readerTheme) applyTheme(resolveLight(getMode()));
    };
    const onShared = (event: Event) => {
      const mode = (event as CustomEvent).detail?.theme;
      if (mode !== "light" && mode !== "dark") return;
      setMode(mode);
      window.dispatchEvent(new Event("thememodechange"));
    };
    const onChange = () => {
      document.documentElement.classList.remove("lb-sepia");
      delete document.documentElement.dataset.readerTheme;
      sync();
    };
    sync();
    system.addEventListener("change", sync);
    window.addEventListener("amr:theme", onShared);
    window.addEventListener("thememodechange", onChange);
    window.addEventListener("pageshow", sync);
    window.addEventListener("focus", sync);
    return () => {
      system.removeEventListener("change", sync);
      window.removeEventListener("amr:theme", onShared);
      window.removeEventListener("thememodechange", onChange);
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);
  return null;
}
