"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/admin/Icon";
import { Button } from "@/components/admin/kit";
import { address, type Show } from "@/lib/admin/comments";

/** Finds comments by their words or by a name, after a short pause in the typing. */
export default function SearchComments({ q, show, article }: { q: string; show: Show | null; article: string | null }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [typed, setTyped] = useState(q);
  const [shown, setShown] = useState(q);
  // Searches sent and not answered yet: their answers are no reason to touch what is typed since.
  const [sent, setSent] = useState<string[]>([]);
  const field = useRef<HTMLInputElement>(null);
  if (q !== shown) {
    setShown(q);
    const i = sent.lastIndexOf(q);
    if (i < 0) setTyped(q);
    setSent(i < 0 ? [] : sent.slice(i + 1));
  }
  const want = typed.trim(), asked = sent.at(-1) ?? q;
  const find = () => {
    if (want === asked) return;
    setSent([...sent, want]);
    start(() => router.replace(address({ show, article, q: want }), { scroll: false }));
  };
  const latest = useRef(find);
  useEffect(() => { latest.current = find; });
  useEffect(() => {
    if (want === asked) return;
    const t = setTimeout(() => latest.current(), 300);
    return () => clearTimeout(t);
  }, [want, asked]);
  return (
    <form className="adm-search co-find" role="search" onSubmit={(e) => { e.preventDefault(); find(); }}>
      <Icon name="search" size={18} />
      <input ref={field} className="adm-input" type="search" value={typed} maxLength={100} onChange={(e) => setTyped(e.target.value)}
        placeholder="Words or a name" aria-label="Find comments by their words or by a name" autoComplete="off" enterKeyHint="search" />
      {busy ? <span className="adm-spin" role="status" aria-label="Searching" /> : typed && <Button look="quiet" small icon="close" label="Clear the search" onClick={() => { setTyped(""); field.current?.focus(); }} />}
    </form>
  );
}
