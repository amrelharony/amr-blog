"use client";
import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from "react";
import { Button } from "./kit";

/** A window over the page. Escape, the cross and a press outside all close it. */
export default function Modal({ open, onClose, title, footer, width, height, className = "", bare, children }: {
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
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);
  const size = { ...(width && { "--w": `${width}px` }), ...(height && { "--h": `${height}px` }) } as CSSProperties;
  return (
    <dialog ref={ref} className={`adm-modal ${className}`} style={size} onClose={onClose}
      {...(bare ? { "aria-label": title } : { "aria-labelledby": id })}
      onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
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
