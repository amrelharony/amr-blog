// Working on a textarea in place. Text goes in the way typing does, so that the
// browser's own undo takes it back.
import type { Edit } from "@/lib/admin/editing";

export function put(area: HTMLTextAreaElement, e: Edit) {
  area.focus({ preventScroll: true });
  // Only what really changes is replaced: the less there is, the less an undo jumps.
  const was = area.value.slice(e.from, e.to);
  const most = Math.min(was.length, e.text.length);
  let head = 0, tail = 0;
  while (head < most && was[head] === e.text[head]) head++;
  while (tail < most - head && was[was.length - 1 - tail] === e.text[e.text.length - 1 - tail]) tail++;
  const from = e.from + head, to = e.to - tail, text = e.text.slice(head, e.text.length - tail);
  if (from !== to || text) {
    area.setSelectionRange(from, to);
    const done = text ? document.execCommand("insertText", false, text) : document.execCommand("delete");
    if (!done) {
      area.setRangeText(text, from, to, "end");
      area.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }
  area.setSelectionRange(...e.select);
}

/** Leaves the focus where it is when a text comes into the editor by itself: put() moves it to the text. */
export function keepFocus(run: () => void) {
  const at = document.activeElement as HTMLElement | null;
  run();
  const now = document.activeElement as HTMLElement | null;
  if (now === at) return;
  now?.blur();
  at?.focus({ preventScroll: true });
}

/** How far down in the textarea a position is, in pixels. Measured on a copy of the text up to there. */
export function heightAt(area: HTMLTextAreaElement, at: number): number {
  const css = getComputedStyle(area);
  const copy = document.createElement("div");
  for (const key of ["font", "letterSpacing", "lineHeight", "padding", "tabSize", "textIndent", "fontKerning", "fontFeatureSettings"] as const) copy.style[key] = css[key];
  Object.assign(copy.style, { position: "absolute", visibility: "hidden", top: "0", left: "0", width: `${area.clientWidth}px`, boxSizing: "border-box", whiteSpace: "pre-wrap", overflowWrap: "break-word" });
  const mark = document.createElement("span");
  mark.textContent = "\u200b";
  copy.append(area.value.slice(0, at), mark);
  document.body.append(copy);
  const top = mark.offsetTop;
  copy.remove();
  return top;
}

/** Puts the caret at a position and that line near the top of the window. */
export function jump(area: HTMLTextAreaElement, at: number) {
  area.focus({ preventScroll: true });
  area.setSelectionRange(at, at);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: Math.max(0, scrollY + area.getBoundingClientRect().top + heightAt(area, at) - 170), behavior: calm ? "auto" : "smooth" });
}

/** The paragraph around a position. */
export function paragraphAt(value: string, at: number): string {
  const from = value.lastIndexOf("\n\n", Math.max(0, at - 1));
  const to = value.indexOf("\n\n", at);
  return value.slice(from < 0 ? 0 : from + 2, to < 0 ? undefined : to);
}

const never = () => () => {};
export const isMac = () => /mac|iphone|ipad/i.test(navigator.platform);
export { never };

/** Lets a textarea grow with its text where the browser can't do so itself. */
export function grow(area: HTMLTextAreaElement | null) {
  if (!area || CSS.supports("field-sizing", "content")) return;
  const y = scrollY;
  area.style.height = "auto";
  area.style.height = `${area.scrollHeight}px`;
  if (scrollY !== y) window.scrollTo({ top: y });
}
