// The opening as the page sees it: who starts it, who may cut it short, and when the page
// is the reader's. The 3D scene (components/HeroScene.tsx) and the title (components/Opening.tsx)
// both follow this one, so they never have to know each other.
import { ENDED, HURRIED, type OpeningName } from "./gate";

declare global {
  interface Window { __openingFree?(): void }
}

/** `wait`: only the title is there. `play`: the scene moves. `land`: everything goes to its place. */
export type Act = "wait" | "play" | "land" | "over";
/** How long the way home takes, in milliseconds. For a reader who doesn't want to wait it is HURRIED. */
export const LANDING = 1000;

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
/** Whether the scene can still begin. Later it would only get in the way of the page. */
export const isWaiting = () => isOpening() && (!act || act === "wait") && !root().dataset.act;

export function onOpening(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function go(next: Act) {
  window.__openingFree?.();
  act = next;
  for (const tell of [...listeners]) tell(next, hurried);
}

// The first script may have ended it before the code that takes over was here.
if (typeof window !== "undefined") window.addEventListener(ENDED, () => { if (act !== "over") go("over"); });

/** Tells whoever still fetches the scene of an opening that it would come too late. */
export const missed = () => new Promise<null>((tell) => {
  if (!isWaiting()) return tell(null);
  const off = onOpening(() => {
    off();
    tell(null);
  });
});

/** The scene has drawn its first picture. Should it get stuck, the page comes after `most` milliseconds. */
export function begin(most: number) {
  if (!isWaiting()) return;
  clearTimeout(timer);
  timer = setTimeout(() => { if (act === "play") land(); }, most);
  go("play");
}

/** The page's own code is here and takes over from the first script's timer. */
export function take(wait: number) {
  if (!opening() || act) return;
  window.__openingFree?.();
  act = "wait";
  // The reader has started to use the page already.
  if (root().dataset.act) return land(true);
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
  delete root().dataset.opening;
  delete root().dataset.act;
  root().style.removeProperty("--landing");
  go("over");
}
