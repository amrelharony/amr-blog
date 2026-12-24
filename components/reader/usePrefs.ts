"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { PREFS_KEY, parsePrefs, prefVariables, type Prefs } from "@/lib/reader/prefs";

function read(): Prefs {
  try {
    return parsePrefs(localStorage.getItem(PREFS_KEY));
  } catch {
    return {};
  }
}

function apply(prefs: Prefs) {
  const html = document.documentElement;
  for (const [name, value] of Object.entries(prefVariables(prefs))) {
    if (value) html.style.setProperty(name, value);
    else html.style.removeProperty(name);
  }
  if (prefs.figures === false) html.dataset.rdFigures = "off";
  else delete html.dataset.rdFigures;
  if (prefs.focus) html.dataset.rdFocus = "";
  else delete html.dataset.rdFocus;
  if (!prefs.theme) return;
  // An explicit choice for reading. Without one the site's own theme is left alone:
  // ThemeManager would not put back what is taken away here.
  html.dataset.readerTheme = prefs.theme;
  html.dataset.amrTheme = prefs.theme === "dark" ? "dark" : "light";
  html.classList.toggle("lb-sepia", prefs.theme === "sepia");
  html.classList.toggle("light-mode", prefs.theme === "light");
}

/** Reading settings, applied to the page while an article is open and gone when the reader leaves it. */
export function usePrefs(): [Prefs, (patch: Prefs) => void] {
  const [prefs, setPrefs] = useState<Prefs>({});
  const themed = useRef(false);

  const update = useCallback((patch: Prefs) => {
    const next = parsePrefs(JSON.stringify({ ...read(), ...patch }));
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch { /* private mode: the choice lasts as long as the page */ }
    setPrefs(next);
    apply(next);
    if (next.theme) themed.current = true;
    else if (themed.current) window.dispatchEvent(new Event("thememodechange"));
  }, []);

  useLayoutEffect(() => {
    const stored = read();
    apply(stored);
    themed.current = !!stored.theme;
    setPrefs(stored);
    // Here and not in an effect: from one article to the next, this has to run before the
    // next article's settings are applied.
    return () => {
      apply({});
      if (!themed.current) return;
      themed.current = false;
      window.dispatchEvent(new Event("thememodechange"));
    };
  }, []);

  useEffect(() => {
    // Choosing a theme for the whole site ends the one chosen for reading.
    const reset = () => {
      if (!themed.current) return;
      themed.current = false;
      const next = read();
      delete next.theme;
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {}
      setPrefs(next);
    };
    window.addEventListener("thememodechange", reset);
    return () => window.removeEventListener("thememodechange", reset);
  }, []);

  return [prefs, update];
}
