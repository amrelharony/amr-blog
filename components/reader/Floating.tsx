"use client";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { articleText } from "./dom";

export interface Box { top: number; bottom: number; left: number; right: number }

/** Where something is on the page, which stays true while the page scrolls. */
export const boxOf = ({ top, bottom, left, right }: DOMRect): Box =>
  ({ top: top + scrollY, bottom: bottom + scrollY, left, right });

/** Beside the words for a pointer, and at the foot of the screen for a thumb. */
export function Floating({ box, label, children, onClose }: { box: Box; label: string; children: ReactNode; onClose?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  // Nothing outside a modal dialog can be used while it is open.
  const host = document.querySelector<HTMLElement>("dialog.rd-walk[open]") ?? document.body;
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const base = host === document.body ? 0 : scrollY;
    const { offsetWidth: width, offsetHeight: height } = element;
    // Over the middle of the words, but not over what stands to the left of the text.
    const edge = host === document.body ? (articleText()?.getBoundingClientRect().left ?? 32) - 20 : 12;
    const left = Math.min(innerWidth - width - 12, Math.max(12, edge, (box.left + box.right - width) / 2));
    const above = box.top - height - 10;
    // A passage taller than the screen leaves no room on either side: then over it, in sight.
    const top = Math.min(above > scrollY + 8 ? above : box.bottom + 10, scrollY + innerHeight - height - 12);
    element.style.setProperty("--left", `${left}px`);
    element.style.setProperty("--top", `${top - base}px`);
    // Only once it is in place, or the page scrolls to where it was.
    element.querySelector<HTMLElement>("[data-focus]")?.focus({ preventScroll: true });
  }, [box, host]);
  useEffect(() => {
    if (!onClose) return;
    const outside = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // The dialog around it stays.
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape, true);
    };
  }, [onClose]);
  return createPortal(<div ref={ref} className="rd-floating" role="group" aria-label={label}>{children}</div>, host);
}
