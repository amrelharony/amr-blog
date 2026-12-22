// Reading settings: what a reader chose, and the CSS variables it turns into.
export const PREFS_KEY = "_lb_reading_prefs";

/** Times the normal speed of the voice. */
export const RATES = [0.8, 1, 1.2, 1.5, 1.75, 2];
export const SIZES = [15, 17, 19, 21, 23, 26, 30] as const;
export const FONTS = [
  ["Serif", "'Source Serif 4',Georgia,serif"],
  ["Sans", "'Inter',sans-serif"],
  ["Mono", "'JetBrains Mono',monospace"],
] as const;
export const SPACINGS = [["Tight", 1.5], ["Normal", 1.72], ["Loose", 2]] as const;
export const WIDTHS = [["Narrow", 31], ["Normal", 36], ["Wide", 44]] as const;
export const THEMES = [["Site", ""], ["Light", "light"], ["Sepia", "sepia"], ["Dark", "dark"]] as const;

export interface Prefs {
  /** Kept as CSS lengths and font lists, the way readers' browsers have stored them so far. */
  fontSize?: string;
  fontFamily?: string;
  theme?: string;
  spacing?: number;
  /** In em, so that a line holds about as many words at every size. */
  width?: number;
  /** Dims everything but the paragraph being read. */
  focus?: boolean;
  /** `false` hides the drawings inside the text. */
  figures?: boolean;
  /** Narration */
  rate?: number;
  voice?: string;
}

const oneOf = <T,>(value: unknown, allowed: readonly T[]) => allowed.includes(value as T) ? value as T : undefined;

/** What is stored may be old, edited or damaged. Anything unknown falls back to the default. */
export function parsePrefs(raw: string | null): Prefs {
  let stored: Record<string, unknown>;
  try {
    stored = JSON.parse(raw || "{}") ?? {};
  } catch {
    return {};
  }
  const prefs: Prefs = {
    fontSize: oneOf(stored.fontSize, SIZES.map((size) => `${size}px`)),
    fontFamily: oneOf(stored.fontFamily, FONTS.map(([, family]) => family as string)),
    theme: oneOf(stored.theme, THEMES.map(([, theme]) => theme as string)) || undefined,
    spacing: oneOf(stored.spacing, SPACINGS.map(([, value]) => value as number)),
    width: oneOf(stored.width, WIDTHS.map(([, value]) => value as number)),
    focus: stored.focus === true || undefined,
    figures: stored.figures === false ? false : undefined,
    rate: typeof stored.rate === "number" && stored.rate >= 0.5 && stored.rate <= 3 ? stored.rate : undefined,
    voice: typeof stored.voice === "string" ? stored.voice : undefined,
  };
  return Object.fromEntries(Object.entries(prefs).filter(([, value]) => value !== undefined));
}

/** The variables app/reader.css reads. Empty ones are left to its defaults. */
export function prefVariables({ fontSize, fontFamily, spacing, width }: Prefs): Record<string, string> {
  return {
    "--rd-size": fontSize ?? "",
    "--rd-font": fontFamily ?? "",
    "--rd-spacing": spacing ? String(spacing) : "",
    "--rd-width": width ? `${width}em` : "",
  };
}

/**
 * The same settings before the first paint of an article, so that a page does not
 * reflow under a reader who likes larger text. Runs in the root layout's inline script.
 * It checks less than parsePrefs, which takes over as soon as the page is alive.
 */
export const PREFS_SCRIPT = `(function(){if(location.pathname.slice(0,3)!=="/p/")return;try{var p=JSON.parse(localStorage.getItem("${PREFS_KEY}")||"{}"),h=document.documentElement;[["--rd-size",p.fontSize],["--rd-font",p.fontFamily],["--rd-spacing",p.spacing],["--rd-width",p.width&&p.width+"em"]].forEach(function(v){if(v[1])h.style.setProperty(v[0],v[1])});if(p.figures===false)h.dataset.rdFigures="off";if(p.theme){h.dataset.readerTheme=p.theme;h.dataset.amrTheme=p.theme==="dark"?"dark":"light";h.classList.toggle("light-mode",p.theme==="light");h.classList.toggle("lb-sepia",p.theme==="sepia")}}catch(e){}})();`;
