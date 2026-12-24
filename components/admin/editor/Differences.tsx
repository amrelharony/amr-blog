"use client";
import { useMemo, type ReactNode } from "react";
import Modal from "@/components/admin/Modal";
import { asSaved, changed, FIELDS, type Form } from "@/lib/admin/article-save";
import { diffText } from "@/lib/admin/diff";
import { dateLabel } from "@/lib/admin/time";

const LONG = ["title", "excerpt", "content", "tldr"];

/** What two texts of an article do not have in common, field by field. */
export default function Differences({ open, onClose, title, before, after, names, footer }: {
  open: boolean;
  onClose: () => void;
  title: string;
  before: Form;
  after: Form;
  /** What the two are called, the older one first. */
  names: [string, string];
  footer?: ReactNode;
}) {
  return <Modal open={open} onClose={onClose} title={title} width={760} height={820} footer={footer}>{open && <Body before={before} after={after} names={names} />}</Modal>;
}

function Body({ before, after, names }: { before: Form; after: Form; names: [string, string] }) {
  const keys = useMemo(() => changed(before, after), [before, after]);
  const say = (f: Form, key: keyof Form) => (key === "date" ? (f.date === "fresh" ? "The day it goes live" : f.date ? dateLabel(f.date) : "As it was") : asSaved(f, key) || "Nothing");
  return (
    <>
      <p className="ed-diff-key"><span><del>Only in {names[0]}</del></span><span><ins>Only in {names[1]}</ins></span></p>
      {keys.map((key) => (
        <section key={key} className="ed-diff">
          <h3>{FIELDS.find(([k]) => k === key)?.[1]}</h3>
          {LONG.includes(key)
            ? <div className="text">{diffText(asSaved(before, key), asSaved(after, key)).map((p, i) => (p.kind === "same" ? <Same key={i} text={p.text} /> : p.kind === "added" ? <ins key={i}>{p.text}</ins> : <del key={i}>{p.text}</del>))}</div>
            : <div className="text"><del>{say(before, key)}</del> <ins>{say(after, key)}</ins></div>}
        </section>
      ))}
    </>
  );
}

/** Long stretches that are the same on both sides are shortened to their ends. */
function Same({ text }: { text: string }) {
  if (text.length < 420) return <span>{text}</span>;
  return <><span>{text.slice(0, 160).replace(/\s+\S*$/, "")}</span><span className="gap"> … </span><span>{text.slice(-160).replace(/^\S*\s+/, "")}</span></>;
}
