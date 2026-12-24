"use client";
// Tri-state theme: "auto" (follows the operating system), "light", "dark".
// The pre-paint inline script in app/layout.tsx sets the initial .light-mode class;
// ThemeManager applies live changes in "auto" mode; ThemeToggle cycles the mode.
export type ThemeMode = "auto" | "light" | "dark";

declare global {
  interface Window {
    AmrNetwork?: { remember(mode: ThemeMode): void; refresh(): void };
  }
}

export function getMode(): ThemeMode {
  try {
    const shared = document.cookie.match(/(?:^|;\s*)amr_theme=(dark|light|auto)(?:;|$)/)?.[1];
    if (shared === "light" || shared === "dark" || shared === "auto") return shared;
    const t = localStorage.getItem("theme");
    if (t === "light" || t === "dark" || t === "auto") return t;
  } catch {}
  return "auto";
}

export function setMode(mode: ThemeMode) {
  try {
    localStorage.setItem("theme", mode);
  } catch {}
}

// Shared UI metadata for mode pickers (ThemeToggle, CommandPalette).
export const THEME_ICONS: Record<ThemeMode, string> = {
  auto: "fa-circle-half-stroke",
  light: "fa-sun",
  dark: "fa-moon",
};
export const THEME_LABELS: Record<ThemeMode, string> = {
  auto: "Theme: Follow device",
  light: "Theme: Light",
  dark: "Theme: Dark",
};

/**
 * The full mode-change ritual: persist, drop the sepia override, and notify
 * ThemeManager (which applies the theme + meta theme-color and re-emits
 * "themechange" for particles/ambient/cursor). Single source of truth for
 * every mode picker.
 */
export function applyMode(mode: ThemeMode) {
  setMode(mode);
  window.AmrNetwork?.remember(mode);
  document.documentElement.classList.remove("lb-sepia");
  window.dispatchEvent(new Event("thememodechange"));
}

export function resolveLight(mode: ThemeMode): boolean {
  return mode === "auto" ? window.matchMedia("(prefers-color-scheme: light)").matches : mode === "light";
}

/** The bar of a phone's browser, and of the installed app. */
export function tintBrowser(light: boolean) {
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute("content", light ? "#faf9f5" : "#102329"));
}

// Apply the resolved theme to the document + notify listeners (particles, ambient, cursor).
export function applyTheme(light: boolean) {
  const html = document.documentElement;
  html.classList.toggle("light-mode", light);
  html.dataset.amrTheme = light ? "light" : "dark";
  tintBrowser(light);
  window.dispatchEvent(new CustomEvent("themechange", { detail: { light } }));
}
