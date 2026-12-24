"use client";
// Ctrl K: any page, any action, any article, by typing a few letters of it.
import { useEffect, useRef, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { NAV_ITEMS } from "@/lib/admin/nav";
import { articleState, ARTICLE_STATE } from "@/lib/admin/status";
import { titleFilter } from "@/lib/admin/search";
import { applyMode } from "@/lib/theme";
import Icon, { type IconName } from "./Icon";
import Modal from "./Modal";
import { Button } from "./kit";

interface Hit { id: string; label: string; note?: string; icon: IconName; group: string; run: () => void }
interface Found { id: string; title: string; published: boolean; scheduled_at: string | null }

function Search({ onClose, go }: { onClose: () => void; go: (href: string) => void }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found[]>([]);
  const [at, setAt] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => {
      const base = getBrowserClient().from("longform_articles").select("id,title,published,scheduled_at");
      const like = titleFilter(q);
      // Before anything is typed: what is still being worked on. Not the live ones, since every visit moves their updated_at.
      const { data } = await (like ? base.ilike("title", like).order("created_at", { ascending: false }) : base.eq("published", false).order("updated_at", { ascending: false })).limit(q.trim() ? 8 : 4);
      if (live) setFound((data ?? []) as Found[]);
    }, q ? 180 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [q]);

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const fits = (text: string) => words.every((w) => text.toLowerCase().includes(w));
  const hits: Hit[] = [
    ...[
      { id: "new", label: "Write an article", icon: "write" as const, group: "Do", also: "new create post", run: () => go("/admin/write") },
      { id: "thought", label: "Post a thought", icon: "thoughts" as const, group: "Do", also: "new create short", run: () => go("/admin/thoughts#new") },
      { id: "light", label: "Use light colours", icon: "sun" as const, group: "Do", also: "theme white day", run: () => applyMode("light") },
      { id: "dark", label: "Use dark colours", icon: "moon" as const, group: "Do", also: "theme black night", run: () => applyMode("dark") },
      { id: "site", label: "Open the site", icon: "out" as const, group: "Do", also: "view public home", run: () => window.open("/", "_blank", "noopener") },
    ].filter((h) => (words.length ? fits(`${h.label} ${h.also}`) : h.id === "new" || h.id === "thought")),
    ...NAV_ITEMS.filter((n) => fits(`${n.label} ${n.also ?? ""}`)).map((n) => ({ id: n.href, label: n.label, icon: n.icon, group: "Go to", run: () => go(n.href) })),
    ...found.map((a) => ({
      id: a.id, label: a.title || "Untitled", note: ARTICLE_STATE[articleState(a)].label, icon: "articles" as const,
      group: words.length ? "Edit an article" : "Not live yet", run: () => go(`/admin/write/${a.id}`),
    })),
  ];
  const picked = Math.min(at, Math.max(0, hits.length - 1));
  const choose = (hit?: Hit) => {
    if (!hit) return;
    onClose();
    hit.run();
  };
  const move = (step: number) => {
    const next = (picked + step + hits.length) % Math.max(1, hits.length);
    setAt(next);
    list.current?.querySelector(`#find-${next}`)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <>
      <div className="top">
        <label>
          <Icon name="search" size={20} />
          <input data-autofocus value={q} placeholder="Find a page, action or article" aria-label="Find a page, action or article"
            role="combobox" aria-expanded="true" aria-controls="find-list" aria-activedescendant={hits.length ? `find-${picked}` : undefined} autoComplete="off" spellCheck={false}
            onChange={(e) => { setQ(e.target.value); setAt(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); move(e.key === "ArrowDown" ? 1 : -1); }
              else if (e.key === "Enter") { e.preventDefault(); choose(hits[picked]); }
            }} />
          <kbd>Esc</kbd>
        </label>
        <Button look="quiet" icon="close" label="Close" onClick={onClose} />
      </div>
      <ul id="find-list" role="listbox" aria-label="Results" ref={list}>
        {hits.map((h, i) => [
          h.group !== hits[i - 1]?.group && <li key={h.group} role="presentation">{h.group}</li>,
          <li key={h.id} id={`find-${i}`} role="option" aria-selected={i === picked} onPointerMove={() => setAt(i)} onClick={() => choose(h)}>
            <Icon name={h.icon} size={18} /><span className="adm-clip">{h.label}</span>{h.note && <small>{h.note}</small>}
          </li>,
        ])}
        {!hits.length && <li role="presentation" style={{ padding: 24, textAlign: "center", fontSize: 15 }}>Nothing matches “{q}”.</li>}
      </ul>
    </>
  );
}

export default function Finder({ open, onClose, go }: { open: boolean; onClose: () => void; go: (href: string) => void }) {
  return <Modal open={open} onClose={onClose} title="Find anything" bare className="adm-finder"><Search onClose={onClose} go={go} /></Modal>;
}
