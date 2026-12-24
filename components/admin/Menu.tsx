"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { Button } from "./kit";
import type { IconName } from "./Icon";

/**
 * A button that opens a short list of links and buttons, given as children. The
 * list closes after a choice, on Escape and on a press elsewhere. It opens upwards
 * where there is no room below, and stays on the screen at either side.
 */
export default function Menu({ label, icon = "more", text, small, up, look = "quiet", children }: {
  /** Names the button. */
  label: string;
  icon?: IconName;
  /** Words on the button itself, when an icon alone is not enough. */
  text?: string;
  small?: boolean;
  /** Opens above the button even where there is room below. */
  up?: boolean;
  look?: "quiet" | "primary";
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const list = open && box.current?.querySelector<HTMLElement>(":scope > div");
    if (!list) return;
    const at = list.getBoundingClientRect(), from = box.current!.getBoundingClientRect();
    const floor = innerHeight - (innerWidth <= 900 ? 78 : 10); // the bar at the bottom of phones
    if (from.bottom + at.height + 8 > floor && from.top - at.height - 8 > 60) list.classList.add("up");
    const aside = at.left < 8 ? 8 - at.left : Math.min(0, document.documentElement.clientWidth - 8 - at.right);
    if (aside) Object.assign(list.style, { marginLeft: `${aside}px`, marginRight: `${-aside}px` });
  }, [open]);
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>("div > :is(a, button)")?.focus({ preventScroll: true });
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const keys = (e: KeyboardEvent) => {
    if (!open) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      box.current?.querySelector<HTMLElement>(":scope > button")?.focus();
    }
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const all = [...(box.current?.querySelectorAll<HTMLElement>(":scope > div > :is(a, button):not(:disabled)") ?? [])];
    all[(all.indexOf(document.activeElement as HTMLElement) + step + all.length) % all.length]?.focus();
  };
  const chosen = (e: MouseEvent) => {
    const item = (e.target as Element).closest("a, button");
    if (!item) return;
    // The list is about to go, so the button takes the focus back: a question that the
    // choice opens then has somewhere to return to.
    if (item.tagName === "BUTTON") box.current?.querySelector<HTMLElement>(":scope > button")?.focus({ preventScroll: true });
    setOpen(false);
  };
  return (
    <div className="adm-menu" ref={box} onKeyDown={keys}>
      <Button look={look} small={small} icon={icon} label={text ? undefined : label} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{text}</Button>
      {open && <div id={id} className={up ? "up" : ""} onClick={chosen}>{children}</div>}
    </div>
  );
}
