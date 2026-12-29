// The opening as the page sees it: who starts it, who may cut it short, and when the page
// is the reader's. The 3D scene (components/HeroScene.tsx) and the title (components/Opening.tsx)
// both follow this one, so they never have to know each other.
import { SEEN, type OpeningName } from "./gate";

export { SEEN };

declare global {
  interface Window { __openingPatience?: number }
}

/** `wait`: only the title is there. `play`: the scene moves. `land`: everything goes to its place. */
export type Act = "wait" | "play" | "land" | "over";
/** How long the way home takes, in milliseconds, and how long for a reader who doesn't want to wait. */
export const LANDING = 1000, HURRIED = 420;

type Listener = (act: Act, hurried: boolean) => void;
const listeners = new Set<Listener>();
let act: Act | null = null;
let hurried = false;
let timer: ReturnType<typeof setTimeout> | undefined;

const root = () => document.documentElement;

/** The opening that is on now, if any. */
export function opening(): OpeningName | null {
  return typeof document === "undefined" || act === "over" ? null : ((root().dataset.opening as OpeningName | undefined) ?? null);
}
export const isOpening = () => opening() !== null;

export function onOpening(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function go(next: Act) {
  act = next;
  for (const tell of [...listeners]) tell(next, hurried);
}

/** The scene has drawn its first picture. */
export function begin() {
  if (!opening() || (act && act !== "wait")) return;
  go("play");
}

/** The page's own code is here and takes over from the first script's timer. */
export function take(wait: number) {
  if (!opening() || act) return;
  clearTimeout(window.__openingPatience);
  act = "wait";
  clearTimeout(timer);
  // A scene that is late has missed its turn. The title goes to its place without it.
  timer = setTimeout(() => { if (act === "wait") land(); }, wait);
}

/** Everything goes to its place on the page. `soon` for a reader who has started to use it. */
export function land(soon = false) {
  if (!opening()) return;
  if (act === "land") {
    if (!soon || hurried) return;
  }
  hurried = soon;
  const time = soon ? HURRIED : LANDING;
  root().style.setProperty("--landing", `${time}ms`);
  root().dataset.act = soon ? "hurry" : "land";
  clearTimeout(timer);
  // The scene says when it is there. If it can't, the page doesn't wait for it.
  timer = setTimeout(finish, time * 1.35 + 60);
  go("land");
}

/** The page is there, and the opening leaves nothing behind. */
export function finish() {
  if (act === "over" || !opening()) return;
  clearTimeout(timer);
  clearTimeout(window.__openingPatience);
  delete root().dataset.opening;
  delete root().dataset.act;
  root().style.removeProperty("--landing");
  go("over");
}
