"use client";
import { useId, useState, type InputHTMLAttributes, type KeyboardEvent } from "react";

export interface Option { value: string; note?: string }

/** A text field that suggests: arrows and Enter choose, and anything else can be typed too. */
export default function Combo({ value, onType, onPick, options, limit = 7, onKeyDown, onBlur, ...rest }: {
  value: string;
  onType: (typed: string) => void;
  onPick: (picked: string) => void;
  options: Option[];
  limit?: number;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "onInput">) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const id = useId();
  const typed = value.trim().toLowerCase();
  const fits = options.filter((o) => o.value.toLowerCase().includes(typed) && o.value.toLowerCase() !== typed);
  // Words that begin with what was typed come first.
  const shown = [...fits.filter((o) => o.value.toLowerCase().startsWith(typed)), ...fits.filter((o) => !o.value.toLowerCase().startsWith(typed))].slice(0, limit);
  const up = open && shown.length > 0;
  const pick = (v: string) => { onPick(v); setAt(-1); };
  const keys = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (step && shown.length) {
      e.preventDefault();
      setOpen(true);
      setAt(up ? (at + step + shown.length + (at < 0 && step < 0 ? 1 : 0)) % shown.length : 0);
    } else if (e.key === "Enter" && up && shown[at]) {
      e.preventDefault();
      pick(shown[at].value);
      setOpen(false);
    } else if (e.key === "Escape" && up) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else onKeyDown?.(e);
  };
  return (
    <span className="ed-combo">
      <input {...rest} value={value} role="combobox" aria-expanded={up} aria-controls={id} aria-autocomplete="list" aria-activedescendant={up && shown[at] ? `${id}-${at}` : undefined} autoComplete="off"
        onChange={(e) => { onType(e.target.value); setOpen(true); setAt(-1); }} onKeyDown={keys} onClick={() => setOpen(true)}
        onBlur={(e) => { setOpen(false); onBlur?.(e); }} />
      {/* The press leaves the focus in the field; the click chooses, so that a swipe over the list only scrolls. */}
      <ul id={id} role="listbox" aria-label="Suggestions" hidden={!up}>
        {shown.map((o, i) => (
          <li key={o.value} id={`${id}-${i}`} role="option" aria-selected={i === at} onPointerDown={(e) => e.preventDefault()} onClick={() => pick(o.value)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setAt(i); }}>
            {o.value}{o.note && <small>{o.note}</small>}
          </li>
        ))}
      </ul>
    </span>
  );
}
