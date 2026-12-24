"use client";
import { useId, useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { Button } from "./kit";

// The open windows, the topmost last. Everything outside that one is dead to the mouse
// and to screen readers, so the console puts its messages into it.
const windows: HTMLDialogElement[] = [];
const watchers = new Set<() => void>();
const watch = (changed: () => void) => {
  watchers.add(changed);
  return () => { watchers.delete(changed); };
};
export const useTopWindow = () => useSyncExternalStore(watch, () => windows.at(-1) ?? null, () => null);

/** On the dark area, not on the window or on something that lies over it. */
const outside = (e: MouseEvent<HTMLDialogElement>) => {
  const at = e.currentTarget.getBoundingClientRect();
  return e.target === e.currentTarget && (e.clientX < at.left || e.clientX > at.right || e.clientY < at.top || e.clientY > at.bottom);
};

/** The key that opened a window, still held down, must not press the button or send the form that now has the focus. */
const held = (e: KeyboardEvent) => { if (e.repeat && e.key === "Enter" && !(e.target as Element).closest("textarea")) e.preventDefault(); };

/**
 * A window over the page. Escape, the cross and a click outside all close it. The
 * focus goes to the first thing in it marked `data-autofocus`, else to its first
 * control, and back to where it was when the window closes.
 */
export default function Modal({ open, onClose, title, footer, width, height, className = "", bare, describedBy, children }: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Buttons along the bottom, the main one last. */
  footer?: ReactNode;
  width?: number;
  height?: number;
  className?: string;
  /** Leaves out the title bar and the padding; `title` then only names the window. */
  bare?: boolean;
  /** The id of a short text that a screen reader reads out after the title. */
  describedBy?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressed = useRef(false);
  const cut = useRef<{ at: HTMLElement | null; under: boolean }>(null);
  const id = useId();
  // Closed while it is still in the page: only then does the browser hand the focus back.
  useLayoutEffect(() => {
    const d = ref.current;
    if (!open || !d) return;
    d.showModal();
    d.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    windows.push(d);
    watchers.forEach((tell) => tell());
    return () => {
      windows.splice(windows.indexOf(d), 1);
      d.close();
      // After a press in the window the browser brings the focus back to a field, but not the
      // caret, and what is typed would go nowhere.
      const at = document.activeElement;
      if (at instanceof HTMLElement && at.matches("textarea, input")) {
        at.blur();
        at.focus({ preventScroll: true });
      }
      watchers.forEach((tell) => tell());
    };
  }, [open]);
  const size = { ...(width && { "--w": `${width}px` }), ...(height && { "--h": `${height}px` }) } as CSSProperties;
  return (
    <dialog ref={ref} className={`adm-modal ${className}`} style={size} aria-describedby={describedBy}
      {...(bare ? { "aria-label": title } : { "aria-labelledby": id })}
      onKeyDown={held}
      // Whether it closes is for the page to say. After a second Escape the browser closes it
      // without asking, and what lies under it too. All come back as they were until the page
      // has answered, and only the topmost asks it.
      onCancel={(e) => {
        const d = e.currentTarget;
        if (!e.cancelable) return void (cut.current = { at: d.querySelector(":focus"), under: windows.at(-1) !== d });
        e.preventDefault();
        onClose();
      }}
      onClose={(e) => {
        const d = e.currentTarget;
        if (!windows.includes(d) || d.open) return;
        d.showModal();
        (cut.current?.at ?? d.querySelector<HTMLElement>("[data-autofocus]"))?.focus();
        if (!cut.current?.under) onClose();
      }}
      // Not on the press alone: the window would be gone before the finger lifts, and the tap
      // would then press what lies under it.
      onPointerDown={(e) => { pressed.current = outside(e); }}
      // The press leaves the focus in the field it was in, for whoever then goes on.
      onMouseDown={(e) => { if (outside(e)) e.preventDefault(); }}
      onClick={(e) => { if (pressed.current && outside(e)) onClose(); pressed.current = false; }}>
      {open && (bare ? children : (
        <>
          <header>
            <h2 id={id}>{title}</h2>
            <Button look="quiet" small icon="close" label="Close" onClick={onClose} />
          </header>
          <div className="body">{children}</div>
          {footer && <footer>{footer}</footer>}
        </>
      ))}
    </dialog>
  );
}
