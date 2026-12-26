"use client";
// Everything about an article that is not its text: when and where it goes, how it is
// filed and found, what is in it and what is still missing.
import { Suspense, use, useEffect, useMemo, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import Engraving from "@/components/Engraving";
import Icon from "@/components/admin/Icon";
import When, { useNow } from "@/components/admin/When";
import { Button, Field, Status } from "@/components/admin/kit";
import { useConsole } from "@/components/admin/Console";
import { getBrowserClient } from "@/lib/supabase/browser";
import { slugTakenServer } from "@/lib/queries/admin-articles";
import { CATEGORIES } from "@/lib/categories";
import { SITE, author } from "@/lib/community";
import { slugify } from "@/lib/format";
import { checklist, wordCount, type CheckItem } from "@/lib/admin/checklist";
import { headings, tidyTags } from "@/lib/admin/editing";
import { ARTICLE_STATE, articleState } from "@/lib/admin/status";
import { count, dateLabel, fromLocalInput, toLocalInput } from "@/lib/admin/time";
import { slugOf } from "@/lib/admin/article-save";
import Combo from "./Combo";
import { edit, useSettled, useStore, type Setup, type State, type Store } from "./store";

export type Tab = "details" | "outline" | "checks";
const DOMAIN = SITE.replace("https://", "");

const forChecks = (s: State) => s.form;
export const useChecks = (store: Store): CheckItem[] => {
  const form = useSettled(store, forChecks);
  return useMemo(() => checklist({ ...form, slug: slugOf(form) }), [form]);
};

/** Asks the site's own AI. Throws an error whose message can be shown. */
async function askAi<T>(what: string, body: unknown): Promise<T> {
  const r = await fetch(`/api/admin/${what}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => {
    throw new Error("The site could not be reached.");
  });
  const got = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (r.status === 401) throw new Error("You were signed out. Sign in again in another tab, then try once more.");
  if (!r.ok) throw new Error(got.error ? `${got.error.replace(/\.$/, "")}.` : `The AI service answered ${r.status}.`);
  return got;
}

const NoAi = ({ what }: { what: string }) => (
  <p className="adm-hint">{what} needs the key of the AI service, which is not set. <Link className="adm-link" href="/admin/health#ai">What to do</Link></p>
);

export default function Details({ store, setup, area, tab, onTab, onJump, onField, onSchedule }: {
  store: Store;
  setup: Setup;
  area: RefObject<HTMLTextAreaElement | null>;
  tab: Tab;
  onTab: (tab: Tab) => void;
  /** To a place in the text. */
  onJump: (at: number) => void;
  /** To the field a check is about. */
  onField: (id: CheckItem["id"]) => void;
  onSchedule: () => void;
}) {
  const checks = useChecks(store);
  const open = checks.filter((c) => !c.ok).length;
  const tabs: [Tab, string, number][] = [["details", "Details", 0], ["outline", "Outline", 0], ["checks", "Checks", open]];
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = tabs.findIndex(([key]) => key === tab), last = tabs.length - 1;
    const to = e.key === "ArrowRight" ? (at === last ? 0 : at + 1) : e.key === "ArrowLeft" ? (at ? at - 1 : last) : e.key === "Home" ? 0 : e.key === "End" ? last : -1;
    if (to < 0) return;
    e.preventDefault();
    onTab(tabs[to][0]);
    e.currentTarget.querySelectorAll("button")[to].focus();
  };
  return (
    <>
      <div className="adm-tabs ed-tabs" role="tablist" aria-label="About the article" onKeyDown={keys}>
        {tabs.map(([key, label, n]) => (
          <button key={key} type="button" role="tab" id={`ed-tab-${key}`} aria-selected={tab === key} tabIndex={tab === key ? 0 : -1} aria-controls="ed-panel" onClick={() => onTab(key)}>
            {label}{n > 0 && <small aria-label={`${n} open`}>{n}</small>}
          </button>
        ))}
      </div>
      <div id="ed-panel" role="tabpanel" aria-labelledby={`ed-tab-${tab}`}>
        {/* Kept in place while another tab shows, so that nothing half typed or just suggested is lost. */}
        <div hidden={tab !== "details"} className="ed-groups">
          <Publishing store={store} setup={setup} onSchedule={onSchedule} />
          <Category store={store} />
          <Tags store={store} setup={setup} />
          <Summary store={store} setup={setup} />
          <Address store={store} />
          <SeriesPart store={store} setup={setup} />
          <Looks store={store} />
        </div>
        {tab === "outline" && <Outline store={store} area={area} onJump={onJump} />}
        {tab === "checks" && <Checks items={checks} onField={onField} />}
      </div>
    </>
  );
}

const Group = ({ title, id, children, note }: { title: string; id?: string; children: ReactNode; note?: ReactNode }) => (
  <section className="ed-group" id={id} aria-label={title}><h2>{title}{note}</h2>{children}</section>
);

// ── Publishing ──

export function ScheduleWarning({ how }: { how: Setup["schedule"] }) {
  const verdict = use(how);
  if (verdict === "ok") return null;
  const message = verdict === "unknown" ? "The hourly publishing status is unavailable." : "Scheduled articles may be delayed.";
  return <p className="ed-warn"><Icon name="warn" size={16} /><span>{message} <Link className="adm-link" href="/admin/health#schedule" target="_blank">Check publishing</Link></span></p>;
}

function Publishing({ store, setup, onSchedule }: { store: Store; setup: Setup; onSchedule: () => void }) {
  const row = useStore(store, (s) => s.row);
  const date = useStore(store, (s) => s.form.date);
  const now = useNow();
  // Open for this saved state of the article only, so that a save closes it again.
  const [at, setChanging] = useState("");
  const changing = !!row && at === row.updated_at;
  const state = row ? articleState(row, now ?? 0) : "draft";
  const look = ARTICLE_STATE[state];
  const seen = useStore(store, (s) => s.seen);
  const set = (d: string) => edit(store, { date: d });
  const typed = date && date !== "fresh" ? date : row?.created_at ?? "";

  return (
    <Group title="Publishing">
      <dl className="ed-facts">
        <div><dt>State</dt><dd>
          <Status tone={look.tone} icon={look.icon}>{look.label}</Status>
          {state === "scheduled" && <span>Scheduled for <When at={row!.scheduled_at} as="moment" />. Checked hourly.</span>}
          {state === "overdue" && <span>It should have gone live <When at={row!.scheduled_at} as="moment" />. <Link className="adm-link" href="/admin/health#schedule">Why it did not</Link></span>}
          {state === "draft" && <span>{row ? "Only you can see it." : "Nothing is saved yet."}</span>}
          {state === "live" && <span>{row!.views ? `Read ${count(row!.views, "time")}.` : "No visits counted yet."}</span>}
          {state !== "live" && <button type="button" className="adm-link" onClick={onSchedule}>{row?.scheduled_at ? "Change the time" : "Set a time to go live"}</button>}
        </dd></div>
        <div><dt>Date readers see</dt><dd>
          {!seen ? <span>{row?.scheduled_at ? "The day it goes live." : "The day you publish it."}</span>
            : state === "live"
              ? changing || date ? (
                <>
                  <input className="adm-input" type="datetime-local" aria-label="Date readers see" value={toLocalInput(typed)} onChange={(e) => { const at = fromLocalInput(e.target.value); if (at) set(at); }} />
                  <span className="adm-hint">Lists are sorted by this date. It changes when you press Update.</span>
                  <button type="button" className="adm-link" onClick={() => { set(""); setChanging(""); }}>Keep {dateLabel(row!.created_at)}</button>
                </>
              ) : <><When at={row!.created_at} /><button type="button" className="adm-link" onClick={() => setChanging(row!.updated_at)}>Change the date</button></>
              : <KeepDate store={store} later={!!row?.scheduled_at} />}
        </dd></div>
      </dl>
      {state === "scheduled" && <Suspense fallback={null}><ScheduleWarning how={setup.schedule} /></Suspense>}
    </Group>
  );
}

/** For an article readers have had before: its old date, or a new one. `later` when it goes live at a set time. */
export function KeepDate({ store, later }: { store: Store; later: boolean }) {
  const row = useStore(store, (s) => s.row);
  const date = useStore(store, (s) => s.form.date);
  if (!row) return null;
  return (
    <span className="ed-choice" role="group" aria-label="Date readers see">
      <button type="button" aria-pressed={!date} onClick={() => edit(store, { date: "" })}>Keep {dateLabel(row.created_at)}</button>
      <button type="button" aria-pressed={!!date} onClick={() => edit(store, { date: "fresh" })}>{later ? "Use the day it goes live" : "Use today"}</button>
    </span>
  );
}

// ── Filing ──

function Category({ store }: { store: Store }) {
  const chosen = useStore(store, (s) => s.form.category);
  return (
    <Group title="Category" id="ed-category">
      <div className="ed-cats" role="group" aria-label="Category">
        {CATEGORIES.map((c) => (
          <button key={c.slug} type="button" aria-pressed={chosen === c.label} onClick={() => edit(store, { category: chosen === c.label ? "" : c.label })}>
            <Icon name="check" size={16} />{c.label}
          </button>
        ))}
      </div>
      {!chosen && <p className="adm-hint">Without one, the article is missing from the category pages.</p>}
    </Group>
  );
}

function Tags({ store, setup }: { store: Store; setup: Setup }) {
  const { toast } = useConsole();
  const tags = useStore(store, (s) => s.form.tags);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [ideas, setIdeas] = useState<string[] | null>(null);
  const has = new Set(tags.map((t) => t.toLowerCase()));

  const add = (words: string[]) => {
    // A tag that is in use keeps its spelling, since each spelling is a page of its own.
    const known = new Map(setup.tags.map((t) => [t.toLowerCase(), t]));
    const clean = words.map((w) => w.trim().replace(/^#/, "").toLowerCase()).filter(Boolean).map((w) => known.get(w) ?? w);
    if (clean.length) edit(store, { tags: tidyTags([...store.get().form.tags, ...clean]) });
    setTyped("");
  };
  const drop = (t: string) => edit(store, { tags: tags.filter((x) => x !== t) });
  const type = (v: string) => {
    if (!v.includes(",")) return setTyped(v);
    const parts = v.split(",");
    const rest = parts.pop() ?? "";
    add(parts);
    setTyped(rest.trimStart());
  };
  const suggest = async () => {
    const { title, excerpt, content } = store.get().form;
    if (!title.trim() && content.trim().length < 50) return toast("Write a title or some text first, so that there is something to go by.", "info");
    setBusy(true);
    try {
      const got = await askAi<{ tags: string[] }>("suggest-tags", { title, excerpt, content, tags });
      const now = new Set(store.get().form.tags.map((t) => t.toLowerCase()));
      setIdeas((got.tags ?? []).filter((t) => !now.has(t.toLowerCase())));
    } catch (e) {
      toast(`No tags suggested. ${(e as Error).message}`, "bad");
    }
    setBusy(false);
  };
  const left = ideas?.filter((t) => !has.has(t.toLowerCase()));

  return (
    <Group title="Tags">
      <div className="ed-tags" onClick={(e) => { if (e.target === e.currentTarget) document.getElementById("ed-tags")?.focus(); }}>
        {tags.map((t) => <span key={t} className="ed-tag">{t}<button type="button" aria-label={`Remove ${t}`} onClick={() => drop(t)}><Icon name="close" size={13} /></button></span>)}
        <Combo id="ed-tags" aria-label="Add a tag" placeholder={tags.length ? "Add another" : "Type a tag, then Enter"} value={typed} options={typed.trim() ? setup.tags.filter((t) => !has.has(t.toLowerCase())).map((value) => ({ value })) : []}
          onType={type} onPick={(t) => add([t])} onBlur={() => add([typed])}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); add([typed]); }
            else if (e.key === "Backspace" && !typed && tags.length) { e.preventDefault(); drop(tags[tags.length - 1]); }
          }} />
      </div>
      {left && (left.length > 0 ? (
        <div className="ed-idea">
          <div className="ed-ideas">{left.map((t) => <button key={t} type="button" className="adm-chip" aria-label={`Add ${t}`} onClick={() => add([t])}><Icon name="plus" size={13} />{t}</button>)}</div>
          <div className="adm-actions">{left.length > 1 && <Button small onClick={() => add(left)}>Add all {left.length}</Button>}<Button small look="quiet" onClick={() => setIdeas(null)}>No, thanks</Button></div>
        </div>
      ) : ideas?.length ? null : <p className="adm-hint" role="status">No other tag of the list fits this text.</p>)}
      {!left?.length && (setup.ai ? <div><Button small icon="spark" busy={busy} onClick={suggest}>Suggest tags</Button></div> : <NoAi what="Suggesting tags" />)}
    </Group>
  );
}

function Summary({ store, setup }: { store: Store; setup: Setup }) {
  const { toast } = useConsole();
  const tldr = useStore(store, (s) => s.form.tldr);
  const [busy, setBusy] = useState(false);
  const [idea, setIdea] = useState<string | null>(null);
  const write = async () => {
    const { title, content } = store.get().form;
    if (content.trim().length < 50) return toast("Write some of the text first. A summary needs something to sum up.", "info");
    setBusy(true);
    try {
      setIdea((await askAi<{ tldr: string }>("summarize", { title, content })).tldr);
    } catch (e) {
      toast(`No summary written. ${(e as Error).message}`, "bad");
    }
    setBusy(false);
  };
  return (
    <Group title="Summary">
      <Field label={<span className="adm-vh">Summary</span>} htmlFor="ed-summary" hint={idea === null && "Shown in a box at the top of the article, one point for each sentence."}>
        <textarea id="ed-summary" className="adm-textarea ed-summary" dir="auto" value={tldr} onChange={(e) => edit(store, { tldr: e.target.value })} placeholder="What a reader should take away" />
      </Field>
      {idea !== null && (
        <div className="ed-idea" role="status">
          <b>{tldr.trim() ? "A suggestion in place of yours" : "A suggestion"}</b>
          <p>{idea}</p>
          <div className="adm-actions">
            <Button small onClick={() => { edit(store, { tldr: idea }); setIdea(null); }}>{tldr.trim() ? "Replace mine" : "Use this"}</Button>
            <Button small look="quiet" busy={busy} onClick={write}>Another</Button>
            <Button small look="quiet" onClick={() => setIdea(null)}>No, thanks</Button>
          </div>
        </div>
      )}
      {idea === null && (setup.ai ? <div><Button small icon="spark" busy={busy} onClick={write}>Write a summary</Button></div> : <NoAi what="Writing a summary" />)}
    </Group>
  );
}

// ── Where it is found ──

function Address({ store }: { store: Store }) {
  const row = useStore(store, (s) => s.row);
  const slug = useStore(store, (s) => s.form.slug);
  const made = useStore(store, (s) => slugOf(s.form));
  const follow = useStore(store, (s) => s.follow);
  const seen = useStore(store, (s) => s.seen);
  const problem = useStore(store, (s) => s.problems.slug);
  const settled = useSettled(store, (s) => slugOf(s.form), 500);
  const [taken, setTaken] = useState("");
  const id = useStore(store, (s) => s.row?.id ?? s.me);
  useEffect(() => {
    if (!settled || settled === row?.slug) return;
    let on = true;
    slugTakenServer(getBrowserClient(), settled, id).then((yes) => { if (on && yes) setTaken(settled); }, () => {});
    return () => { on = false; };
  }, [settled, id, row?.slug]);
  const moved = !!row?.published && made !== row.slug;
  const error = problem ?? (taken && taken === made ? "Another article already uses this address." : undefined);
  return (
    <Group title="Address">
      <Field label={<span className="adm-vh">Address</span>} htmlFor="ed-slug" error={error}>
        <input id="ed-slug" className="adm-input" value={slug} spellCheck={false} autoComplete="off" autoCapitalize="none" aria-invalid={!!error || undefined} placeholder={made || "made-from-the-title"}
          onChange={(e) => { store.set({ follow: false }); edit(store, { slug: e.target.value }); }} onBlur={() => { if (slug && slug !== made) edit(store, { slug: made }); }} />
      </Field>
      <p className="adm-hint ed-url">{DOMAIN}/p/<b>{made || "…"}</b></p>
      {moved && <p className="ed-warn"><Icon name="warn" size={16} /><span>Links to the old address stop working. There is no redirect. <button type="button" className="adm-link" onClick={() => edit(store, { slug: row.slug })}>Keep the old one</button></span></p>}
      {!moved && !follow && !seen && <button type="button" className="adm-link" onClick={() => { store.set({ follow: true }); edit(store, { slug: slugify(store.get().form.title) }); }}>Make it from the title</button>}
    </Group>
  );
}

function SeriesPart({ store, setup }: { store: Store; setup: Setup }) {
  const name = useStore(store, (s) => s.form.series_name);
  const part = useStore(store, (s) => s.form.series_order);
  // The article as it was when the list of series was read, with its part in that list.
  const [row] = useState(() => store.get().row);
  const one = setup.series.find((s) => s.name.toLowerCase() === name.trim().toLowerCase());
  const own = one && row?.series_name === one.name ? one.parts.indexOf(row.series_order ?? 0) : -1;
  const others = one?.parts.filter((_, i) => i !== own) ?? [];
  const next = Math.max(0, ...others) + 1;
  const clash = !!part && others.includes(Number(part));
  const pick = (v: string) => {
    const s = setup.series.find((x) => x.name === v);
    edit(store, { series_name: v, ...(s && s.name !== row?.series_name && { series_order: String(Math.max(0, ...s.parts) + 1) }) });
  };
  return (
    <Group title="Series">
      <div className="ed-series">
        <Field label="Name" htmlFor="ed-series"><Combo id="ed-series" className="adm-input" value={name} placeholder="None" options={setup.series.map((s) => ({ value: s.name, note: s.parts.length ? count(s.parts.length, "part") : undefined }))} onType={(v) => edit(store, { series_name: v })} onPick={pick} /></Field>
        <Field label="Part" htmlFor="ed-part"><input id="ed-part" className="adm-input" inputMode="numeric" value={part} disabled={!name.trim()} onChange={(e) => edit(store, { series_order: e.target.value.replace(/\D/g, "").slice(0, 3) })} /></Field>
      </div>
      {one && others.length > 0 && (clash
        ? <p className="ed-warn"><Icon name="warn" size={16} /><span>There is a part {part} already. <button type="button" className="adm-link" onClick={() => edit(store, { series_order: String(next) })}>Make this part {next}</button></span></p>
        : <p className="adm-hint">{others.length === 1 ? `Part ${others[0]} is` : `Parts ${others.slice(0, -1).join(", ")} and ${others.at(-1)} are`} there already.</p>)}
    </Group>
  );
}

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, "")} …` : s);

/** What a search and a shared link make of the fields, cut where the checklist says a search cuts. */
function Looks({ store }: { store: Store }) {
  const title = useStore(store, (s) => s.form.title.trim()) || "Title";
  const excerpt = useStore(store, (s) => s.form.excerpt.trim());
  const category = useStore(store, (s) => s.form.category) || "Fintech Bilinguals";
  const slug = useSettled(store, (s) => slugOf(s.form), 700) || "address";
  return (
    <Group title="How it looks">
      <figure className="ed-look">
        <figcaption>In a search</figcaption>
        <div className="ed-found">
          <span>{DOMAIN} › p › {slug}</span>
          <b>{cut(title, 70)}</b>
          <p>{excerpt ? cut(excerpt, 200) : <em>Without an excerpt, search engines pick a piece of the text.</em>}</p>
        </div>
      </figure>
      <figure className="ed-look">
        <figcaption>Preview if you share on LinkedIn</figcaption>
        <div className="ed-post">
          <header><i aria-hidden="true">AE</i><span><b>{author.name}</b><small>Just now</small></span></header>
          <p>{title}{excerpt && <><br /><br />{cut(excerpt, 180)}</>}</p>
          <div className="ed-card" data-long={title.length > 70 || undefined}><span><small>{category}</small><b>{title.slice(0, 140)}</b><small>Amr Elharony</small></span><Engraving seed={slug} /></div>
          <footer><b>{cut(title, 90)}</b><small>{DOMAIN}</small></footer>
        </div>
      </figure>
    </Group>
  );
}

// ── What is in it, and what is missing ──

function Outline({ store, area, onJump }: { store: Store; area: RefObject<HTMLTextAreaElement | null>; onJump: (at: number) => void }) {
  const content = useSettled(store, (s) => s.form.content);
  const items = useMemo(() => headings(content), [content]);
  const [here, setHere] = useState(-1);
  useEffect(() => {
    const look = () => { if (document.activeElement === area.current) setHere(area.current!.selectionStart); };
    document.addEventListener("selectionchange", look);
    return () => document.removeEventListener("selectionchange", look);
  }, [area]);
  if (!items.length) return (
    <div className="ed-group"><p className="adm-hint">Headings of the text show up here, and a press goes to them. Begin a line with ## and a space, or press Ctrl Alt 2.</p></div>
  );
  const top = Math.min(...items.map((h) => h.level));
  const now = items.findLastIndex((h) => h.at <= here);
  return (
    <ol className="ed-outline">
      {items.map((h, i) => {
        const words = wordCount(content.slice(h.at, items[i + 1]?.at));
        return (
          <li key={h.at} style={{ paddingLeft: (h.level - top) * 16 }}>
            <button type="button" aria-current={i === now || undefined} onClick={() => onJump(h.at)}><span>{h.text}</span><small className="num">{count(words, "word")}</small></button>
          </li>
        );
      })}
    </ol>
  );
}

function Checks({ items, onField }: { items: CheckItem[]; onField: (id: CheckItem["id"]) => void }) {
  const open = items.filter((c) => !c.ok).length;
  return (
    <div className="ed-group">
      <h2>{open ? "Before it goes live" : "Ready to go live"}</h2>
      <ul className="ed-checks">
        {[...items].sort((a, b) => Number(a.ok) - Number(b.ok) || Number(b.must) - Number(a.must)).map((c) => (
          <li key={c.id} className={c.ok ? "ok" : c.must ? "bad" : "warn"}>
            <button type="button" onClick={() => onField(c.id)}><Icon name={c.ok ? "live" : c.must ? "bad" : "warn"} size={18} /><span>{c.says}{!c.ok && c.must && <small>It can’t go live without this.</small>}</span></button>
          </li>
        ))}
      </ul>
    </div>
  );
}
