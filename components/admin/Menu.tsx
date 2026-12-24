"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "./kit";
import type { IconName } from "./Icon";

/**
 * A button that opens a short list of links and buttons, given as children. The
 * list closes after a choice, on Escape and on a press elsewhere.
 */
export default function Menu({ label, icon = "more", text, small, up, look = "quiet", children }: {
  /** Names the button. */
  label: string;
  icon?: IconName;
  /** Words on the button itself, when an icon alone is not enough. */
  text?: string;
  small?: boolean;
  /** Opens above the button. */
  up?: boolean;
  look?: "quiet" | "primary";
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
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
  return (
    <div className="adm-menu" ref={box} onKeyDown={keys}>
      <Button look={look} small={small} icon={icon} label={text ? undefined : label} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{text}</Button>
      {open && <div id={id} className={up ? "up" : ""} onClick={(e) => { if ((e.target as Element).closest("a, button")) setOpen(false); }}>{children}</div>}
    </div>
  );
}
