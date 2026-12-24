"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { Button } from "./kit";
import type { IconName } from "./Icon";

const itemsOf = (box: HTMLElement | null) => [...(box?.querySelectorAll<HTMLElement>(":scope > div > :is(a, button):not(:disabled)") ?? [])];
const height = (bar: string) => document.querySelector(bar)?.getBoundingClientRect().height ?? 0;

/**
 * A button that opens a short list of links and buttons, given as children. The
 * list closes after a choice, on Escape, on a press elsewhere and when the focus
 * moves on. It opens upwards where there is no room below, and stays on the screen
 * between the bars of a phone.
 */
export default function Menu({ label, icon = "more", text, small, up, look = "quiet", busy, children }: {
  /** Names the button. */
  label: string;
  icon?: IconName;
  /** Words on the button itself, when an icon alone is not enough. */
  text?: string;
  small?: boolean;
  /** Opens above the button even where there is room below. */
  up?: boolean;
  look?: "quiet" | "primary";
  /** While a choice is being carried out: the button turns, and keeps the focus. */
  busy?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  /** Until then a tap on the list is the second half of a double tap on the button. */
  const early = useRef(0);
  const id = useId();
  useLayoutEffect(() => {
    const list = box.current?.querySelector<HTMLElement>(":scope > div");
    if (!open || !box.current || !list) return;
    const from = box.current.getBoundingClientRect(), at = list.getBoundingClientRect();
    const top = height(".adm-top") + 8, floor = innerHeight - height(".adm-tabbar") - 8;
    const tall = Math.min(list.offsetHeight, floor - top);
    const above = from.top - 6 - top, below = floor - from.bottom - 6;
    const over = up ? above >= tall || above > below : below < tall && above > below;
    list.classList.toggle("up", over);
    // On a low screen it fits on neither side. It then goes beside its button, or over it where
    // there is no room, and scrolls only when the whole screen is too low: a choice out of sight
    // would not be missed.
    if (tall < list.offsetHeight) Object.assign(list.style, { maxHeight: `${tall}px`, overflowY: "auto", overscrollBehavior: "contain" });
    const missing = tall - (over ? above : below);
    if (missing > 0) list.style.setProperty(over ? "margin-bottom" : "margin-top", `${-missing}px`);
    const edge = document.documentElement.clientWidth - 8;
    const beside = missing > 0 && (from.left - 6 - at.width >= 8 ? from.left - 6 - at.right : from.right + 6 + at.width <= edge ? from.right + 6 - at.left : 0);
    early.current = missing > 0 && !beside ? performance.now() + 350 : 0;
    const aside = beside || (at.left < 8 ? 8 - at.left : Math.min(0, edge - at.right));
    if (aside) Object.assign(list.style, { marginLeft: `${aside}px`, marginRight: `${-aside}px` });
  }, [open, up]);
  useEffect(() => {
    if (!open) return;
    itemsOf(box.current)[0]?.focus({ preventScroll: true });
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const back = () => box.current?.querySelector<HTMLElement>(":scope > button")?.focus({ preventScroll: true });
  const keys = (e: KeyboardEvent) => {
    if (e.repeat && e.key === "Enter") return e.preventDefault(); // the key that opened it, still held down
    if (!open) return;
    // The finder opens over the page and gives the focus back to where it was, so not to a choice that is gone by then.
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      setOpen(false);
      return back();
    }
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      back();
    }
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const all = itemsOf(box.current), i = all.indexOf(document.activeElement as HTMLElement);
    all[i < 0 && step < 0 ? all.length - 1 : (i + step + all.length) % all.length]?.focus();
  };
  const chosen = (e: MouseEvent) => {
    if (!(e.target as Element).closest("a, button")) return;
    // The list is about to go, so the button takes the focus back: a question that the
    // choice opens then has somewhere to return to.
    back();
    setOpen(false);
  };
  // The box can hold the focus itself, because a press in Safari never gives it to a button but
  // to what lies around it: that would be the page, and the list would close before the choice.
  const left = (e: FocusEvent) => { if (open && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); };
  return (
    <div className="adm-menu" ref={box} tabIndex={-1} onKeyDown={keys} onBlur={left}>
      <Button look={look} small={small} icon={icon} label={text ? undefined : label} aria-expanded={open} aria-controls={id} busy={busy} onClick={() => setOpen(!open)}>{text}</Button>
      {open && <div id={id} onClickCapture={(e) => { if (performance.now() < early.current) { e.preventDefault(); e.stopPropagation(); } }} onClick={chosen}>{children}</div>}
    </div>
  );
}
