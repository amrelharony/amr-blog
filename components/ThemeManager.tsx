"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { getMode, resolveLight, applyTheme, setMode, tintBrowser } from "@/lib/theme";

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
    // The colours that wait for his lamp. Whoever presses again meanwhile gets them at once, and then the other ones.
    let waiting: (() => void) | undefined;
    const hurry = () => waiting?.();
    const onChange = () => {
      waiting?.();
      const html = document.documentElement, light = resolveLight(getMode()), was = html.classList.contains("light-mode");
      let done = false;
      const change = () => {
        if (done) return;
        done = true;
        waiting = undefined;
        html.classList.remove("lb-sepia");
        delete html.dataset.readerTheme;
        sync();
      };
      // Amr has a lamp for this. If he is there he clicks it (components/useCompanion.ts), and the colours change with it.
      const his = light !== was && !html.dataset.readerTheme &&
        !window.dispatchEvent(new CustomEvent("amr:lamp", { cancelable: true, detail: { light, change } }));
      if (!his) change();
      // The bar with the sites may have changed already (public/amr-network.js). It waits for him too.
      else {
        waiting = change;
        html.dataset.amrTheme = was ? "light" : "dark";
      }
    };
    sync();
    system.addEventListener("change", sync);
    window.addEventListener("amr:theme", onShared);
    window.addEventListener("thememodechange", onChange);
    window.addEventListener("click", hurry, true);
    window.addEventListener("pageshow", sync);
    window.addEventListener("focus", sync);
    return () => {
      system.removeEventListener("change", sync);
      window.removeEventListener("amr:theme", onShared);
      window.removeEventListener("thememodechange", onChange);
      window.removeEventListener("click", hurry, true);
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);
  // Each page brings the default colour for the browser's own bar with it.
  const path = usePathname();
  useEffect(() => {
    const frame = requestAnimationFrame(() => tintBrowser(document.documentElement.classList.contains("light-mode")));
    return () => cancelAnimationFrame(frame);
  }, [path]);
  return null;
}
