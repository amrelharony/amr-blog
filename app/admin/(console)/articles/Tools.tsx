"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/admin/Icon";
import Modal from "@/components/admin/Modal";
import { Button } from "@/components/admin/kit";
import { CATEGORY_LABELS } from "@/lib/categories";
import { count } from "@/lib/admin/time";
import { CLEARED, ORDERS, isNarrowed, orderOf, ordersFor, setCount, usualOrder, type ListState, type Needs, type Sort } from "@/lib/admin/article-list";
import type { Go } from "./Articles";

/** Searches after a short pause in the typing. The field always holds what was typed, however late the rows come. */
function Search({ q, onSearch }: { q: string; onSearch: (q: string) => void }) {
  const [typed, setTyped] = useState(q);
  const [shown, setShown] = useState(q);
  // Searches sent and not answered yet. An answer to one of them is no reason to touch the field.
  const [sent, setSent] = useState<string[]>([]);
  const field = useRef<HTMLInputElement>(null);
  if (q !== shown) {
    setShown(q);
    const i = sent.lastIndexOf(q);
    if (i < 0) setTyped(q);
    setSent(i < 0 ? [] : sent.slice(i + 1));
  }
  const want = typed.trim();
  const asked = sent.at(-1) ?? q;
  const send = () => {
    if (want === asked) return;
    setSent([...sent, want]);
    onSearch(want);
  };
  const sender = useRef(send);
  useEffect(() => { sender.current = send; });
  useEffect(() => {
    if (want === asked) return;
    const t = setTimeout(() => sender.current(), 300);
    return () => clearTimeout(t);
  }, [want, asked]);
  return (
    <form className="adm-search ar-search" role="search" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <Icon name="search" size={18} />
      <input ref={field} className="adm-input" type="search" value={typed} maxLength={100} onChange={(e) => setTyped(e.target.value)}
        placeholder="Search titles and text" aria-label="Search titles and text" autoComplete="off" enterKeyHint="search" />
      {typed && <Button look="quiet" small icon="close" label="Clear the search" onClick={() => { setTyped(""); field.current?.focus(); }} />}
    </form>
  );
}

interface Choice { value: string; label: string }

function Choices({ name, title, value, all, onChoose }: { name: string; title: string; value: string; all: Choice[]; onChoose: (value: string) => void }) {
  return (
    <fieldset className="ar-choices">
      <legend>{title}</legend>
      {all.map((c) => (
        <label key={c.value}>
          <input type="radio" name={name} value={c.value} checked={value === c.value} onChange={() => onChoose(c.value)} />
          <span>{c.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

function Pick({ id, label, value, all, onChoose }: { id: string; label: string; value: string; all: Choice[]; onChoose: (value: string) => void }) {
  return (
    <span className="ar-pick">
      <label className="adm-vh" htmlFor={id}>{label}</label>
      <select id={id} className={`adm-select ${value ? "on" : ""}`} value={value} onChange={(e) => onChoose(e.target.value)}>
        {all.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
      </select>
    </span>
  );
}

export default function Tools({ state, go, found, lacking, picking, onPicking }: {
  /** What was asked for, answered or not. */
  state: ListState;
  go: Go;
  /** How many articles are listed. */
  found: number;
  lacking?: { category: number; details: number };
  picking: boolean;
  /** Brings out the checkboxes on phones. Not given when there is nothing to select. */
  onPicking?: () => void;
}) {
  const [open, setOpen] = useState(false);
  // Everything chosen in the window is one step to go back over, however many presses it took.
  const [stepped, setStepped] = useState(false);
  const choose = (change: Partial<ListState>) => {
    go(change, open && stepped);
    setStepped(true);
  };
  const n = setCount(state);
  const some = (x?: number) => (x == null ? "" : ` (${x.toLocaleString("en")})`);
  const categories: Choice[] = [{ value: "", label: "Any category" }, ...CATEGORY_LABELS.map((c) => ({ value: c, label: c }))];
  const needs: Choice[] = [
    { value: "", label: "Complete or not" },
    { value: "category", label: `No category${some(lacking?.category)}` },
    { value: "details", label: `No excerpt, summary or tags${some(lacking?.details)}` },
  ];
  // The usual order stands for "nothing chosen", so that the address stays short.
  const sorts: Choice[] = ordersFor(state).map((o) => ({ value: o === usualOrder(state) ? "" : o, label: ORDERS[o] }));
  const set = {
    category: (category: string) => choose({ category }),
    needs: (v: string) => choose({ needs: v as Needs }),
    sort: (v: string) => choose({ sort: v as Sort | "" }),
  };
  const clear = () => go(CLEARED);
  return (
    <div className="adm-tools ar-tools">
      <Search q={state.q} onSearch={(q) => go({ q }, true)} />
      <div className="ar-wide">
        <Pick id="ar-category" label="Category" value={state.category} all={categories} onChoose={set.category} />
        <Pick id="ar-needs" label="What is missing" value={state.needs} all={needs} onChoose={set.needs} />
        <Pick id="ar-order" label="Order" value={state.sort} all={sorts} onChoose={set.sort} />
      </div>
      <div className="ar-narrow">
        <Button icon="filter" onClick={() => { setStepped(false); setOpen(true); }} aria-haspopup="dialog">Filter{n > 0 && <b className="ar-n">{n}<span className="adm-vh"> on</span></b>}</Button>
        {onPicking && <Button icon="check" aria-pressed={picking} onClick={onPicking}>Select</Button>}
      </div>
      {(isNarrowed(state) || state.sort) && <Button look="quiet" icon="close" className="ar-reset" onClick={clear}>Clear</Button>}

      <Modal open={open} onClose={() => setOpen(false)} title="Filter" className="ar-sheet" footer={
        <>
          {n > 0 && <Button look="quiet" onClick={() => choose({ ...CLEARED, q: state.q })}>Clear</Button>}
          <Button look="primary" onClick={() => setOpen(false)}>{found ? `Show ${count(found, "article")}` : "Nothing fits these"}</Button>
        </>
      }>
        <Choices name="category" title="Category" value={state.category} all={categories} onChoose={set.category} />
        <Choices name="needs" title="What is missing" value={state.needs} all={needs} onChoose={set.needs} />
        <Choices name="order" title="Order" value={orderOf(state) === usualOrder(state) ? "" : state.sort} all={sorts} onChoose={set.sort} />
      </Modal>
    </div>
  );
}
