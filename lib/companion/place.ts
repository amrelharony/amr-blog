import { useSyncExternalStore } from "react";
import type { Signal } from "./signals";

// Where Amr is. He is on the page once: when a tool has him (components/ToolGuide.tsx),
// his usual place in the corner is empty until he comes back.

/** Sent on window when public/amr-sprite.js can be used. */
export const READY = "amr:ready";
/** The key in localStorage for a visitor who sent him away. */
export const HIDDEN = "fintech-amr-hidden";

let tools = 0;
const watchers = new Set<() => void>();
const changed = () => watchers.forEach((watcher) => watcher());

/** He goes into a tool. Call what it returns when he leaves it. */
export function goInside(): () => void {
  tools++;
  changed();
  let left = false;
  return () => {
    if (left) return;
    left = true;
    tools--;
    changed();
  };
}

function watch(watcher: () => void) {
  watchers.add(watcher);
  return () => { watchers.delete(watcher); };
}
/** Sends him out of a tool to something that he can work at there. It tells whether he goes. */
type Out = (signal: Signal, from: Element) => boolean;
let out: Out | null = null;
export const goOut: Out = (signal, from) => !!out?.(signal, from);
/** For components/useCompanion.ts, which knows what he can do on the page. */
export function onGoOut(next: Out): () => void {
  out = next;
  return () => { if (out === next) out = null; };
}
export const isInside = () => tools > 0;
export const useInside = () => useSyncExternalStore(watch, isInside, () => false);
