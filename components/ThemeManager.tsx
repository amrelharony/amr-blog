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
      const { theme: mode, shared } = (event as CustomEvent).detail ?? {};
      if (mode !== "light" && mode !== "dark" && mode !== "auto") return;
      setMode(mode);
      // Resuming a tab should not clear the article's reading preferences.
      if (shared && document.documentElement.dataset.readerTheme) return;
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
