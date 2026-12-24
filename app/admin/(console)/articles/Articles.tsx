"use client";
import { useEffect, useOptimistic, useRef, useState, useTransition, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Again from "@/components/admin/Again";
import { useComeback } from "@/components/admin/Console";
import Icon from "@/components/admin/Icon";
import Menu from "@/components/admin/Menu";
import { Button, Notice, PageHead, Status, btn } from "@/components/admin/kit";
import { CATEGORY_LABELS } from "@/lib/categories";
import { count } from "@/lib/admin/time";
import { PAGE_SIZE, TABS, between, changed, headline, inTab, listHref, orderOf, pageNumbers, total, type ArticleRow, type ListState } from "@/lib/admin/article-list";
import type { ArticleList } from "@/lib/queries/admin-articles";
import Nothing from "./Nothing";
import Row from "./Row";
import Tools from "./Tools";
import { useWork, type Ids } from "./work";

const NONE: Ids = new Set();

type Change = Partial<ListState>;
/** Shows the list with something changed; `instead` leaves no step to come back to. */
export type Go = (change: Change, instead?: boolean) => void;

/** A real link that keeps the old rows in place until the new ones are there. */
function To({ from, change, go, className, current, label, children }: { from: ListState; change: Change; go: Go; className?: string; current?: boolean; label?: string; children: ReactNode }) {
  return (
    <Link href={listHref(changed(from, change))} prefetch={false} className={className} aria-current={current ? "page" : undefined} aria-label={label}
      onNavigate={(e) => { e.preventDefault(); go(change); }}>{children}</Link>
  );
}

export default function Articles({ state, list }: { state: ListState; list: ArticleList | null }) {
  const router = useRouter();
  const [waiting, startWaiting] = useTransition();
  // What was asked for last, while `state` and `list` are still the ones before it.
  const [asked, setAsked] = useOptimistic(state);
  const [, startRefresh] = useTransition();
  const [chosen, setChosen] = useState<Ids>(NONE);
  const [leaving, setLeaving] = useState<Ids>(NONE);
  const [picking, setPicking] = useState(false);
  const [at, setAt] = useState<string | null>(null);
  const last = useRef<string | null>(null);
  const box = useRef<HTMLElement>(null);

  const here = listHref(state);
  const rows = list?.rows ?? [];
  // What was chosen counts for the rows in sight only, so nothing can be changed unseen.
  const [seen, setSeen] = useState({ list, here });
  if (seen.list !== list) {
    const ids = new Set(rows.map((r) => r.id));
    const still = (set: Ids) => (seen.here === here ? new Set([...set].filter((id) => ids.has(id))) : NONE);
    setSeen({ list, here });
    setChosen(still(chosen));
    setLeaving(still(leaving));
  }

  const go: Go = (change, instead) => {
    const next = changed(asked, change);
    startWaiting(() => {
      setAsked(next);
      router[instead ? "replace" : "push"](listHref(next), { scroll: false });
    });
  };
  const turn: Go = (change) => {
    box.current?.focus({ preventScroll: true });
    box.current?.scrollIntoView({ block: "start" });
    go(change);
  };
  const refresh = () => startRefresh(() => router.refresh());
  const clear = () => {
    setChosen(NONE);
    setPicking(false);
  };
  const comesBack = useComeback((id) => box.current?.querySelector(`li.ar-row:not([inert]) [id="ar-${id}"]`));
  const work = useWork({ state, refresh, setLeaving, onDone: clear, onUndo: comesBack });

  const sorting = state.needs === "category";
  const left = rows.filter((r) => !leaving.has(r.id));
  const picked = left.filter((r) => chosen.has(r.id));
  const now = left.find((r) => r.id === at) ?? left[0];

  // What the bar is doing with the chosen ones. Until that is done, it takes no other order.
  const [doing, setDoing] = useState<string | null>(null);
  const order = async (what: string, does: () => Promise<unknown>) => {
    if (doing) return;
    setDoing(what);
    try { await does(); } finally { setDoing(null); }
  };
  const does = (what: string, run: () => Promise<unknown>) => ({ busy: doing === what, disabled: !!doing && doing !== what, onClick: () => void order(what, run) });

  const pick = (id: string, on: boolean, range: boolean) => {
    const ids = range ? between(left.map((r) => r.id), last.current, id) : [id];
    last.current = id;
    setChosen((had) => {
      const next = new Set(had);
      for (const i of ids) if (on) next.add(i); else next.delete(i);
      return next;
    });
  };
  const pickAll = () => setChosen(picked.length === left.length ? NONE : new Set(left.map((r) => r.id)));

  /** Gives the row its category and moves on to the next one. */
  const sort = (row: ArticleRow, category: string) => {
    const i = left.indexOf(row), next = left[i + 1] ?? left[i - 1];
    if (next) {
      setAt(next.id);
      document.getElementById(`ar-${next.id}`)?.focus({ preventScroll: true });
      document.getElementById(`ar-${next.id}`)?.closest("li")?.scrollIntoView({ block: "nearest" });
    } else box.current?.focus({ preventScroll: true });
    void work.setCategory([row], category);
  };
  const pressed = useRef<(n: number) => boolean>(() => false);
  useEffect(() => {
    pressed.current = (n) => {
      if (!sorting || !now || !CATEGORY_LABELS[n - 1]) return false;
      sort(now, CATEGORY_LABELS[n - 1]);
      return true;
    };
  });
  useEffect(() => {
    if (!sorting) return;
    const keys = (e: globalThis.KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented || document.querySelector("dialog[open]")) return;
      // A click on an empty part of the page puts the focus on the page's main part.
      if (el !== document.body && el.id !== "main-content" && !box.current?.contains(el)) return;
      if (/^[1-9]$/.test(e.key) && pressed.current(Number(e.key))) e.preventDefault();
    };
    document.addEventListener("keydown", keys);
    return () => document.removeEventListener("keydown", keys);
  }, [sorting]);

  // An action can take away the row that had the focus, or the bar below. The nearest row that stays then takes it.
  useEffect(() => {
    const held = document.activeElement;
    if (!at || !held || (held !== document.body && !held.closest("[inert]"))) return;
    const all = [...(box.current?.querySelectorAll<HTMLElement>("li.ar-row") ?? [])];
    const stays = (li: HTMLElement) => !li.inert;
    const from = Math.max(0, all.findIndex((li) => li.querySelector(`[id="ar-${at}"]`)));
    const to = all.slice(from).find(stays) ?? all.slice(0, from).findLast(stays);
    (to?.querySelector<HTMLElement>(".ar-link") ?? box.current)?.focus({ preventScroll: true });
    // Only who sees the focus is taken to it.
    if (to?.querySelector(":focus-visible")) to.scrollIntoView({ block: "nearest" });
  }, [at, leaving, chosen, list]);

  // The arrows walk from row to row, on whatever was in focus there.
  const walk = (e: KeyboardEvent<HTMLElement>) => {
    const el = e.target as HTMLElement;
    if (e.key === "Escape" && chosen.size) return clear();
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    const from = el.closest<HTMLElement>("li.ar-row");
    if (!step || !from || e.defaultPrevented || el.closest(".adm-menu")) return;
    const all = [...(box.current?.querySelectorAll<HTMLElement>("li.ar-row:not([inert])") ?? [])];
    const to = all[all.indexOf(from) + step];
    if (!to) return;
    e.preventDefault();
    to.querySelector<HTMLElement>(el.matches("input") ? "input" : ".ar-link")?.focus({ preventScroll: true });
    to.scrollIntoView({ block: "nearest" });
  };

  const counts = list?.counts;
  const found = counts ? inTab(counts, state.status) - (rows.length - left.length) : 0;
  const unsorted = sorting && !state.q && !state.status ? found : 0;
  const from = (state.page - 1) * PAGE_SIZE + 1;

  return (
    <>
      <PageHead title="Articles" sub={list ? headline(list.library) : undefined}>
        <Link className={`${btn("primary")} ar-write`} href="/admin/write"><Icon name="write" size={18} />Write an article</Link>
      </PageHead>

      <nav className="adm-tabs ar-tabs" aria-label="Articles by status">
        {TABS.map((t) => (
          <To key={t.key} from={asked} change={{ status: t.key }} go={go} current={asked.status === t.key}>
            {t.label}{counts && <small>{inTab(counts, t.key).toLocaleString("en")}</small>}
            {t.key === "scheduled" && !!counts?.late && <Status tone="bad">{counts.late}<span> late</span></Status>}
          </To>
        ))}
      </nav>
      <Tools state={asked} go={go} found={found} lacking={list?.lacking} picking={picking} onPicking={rows.length ? () => (picking ? clear() : setPicking(true)) : undefined} />
      <p className="adm-vh" role="status">{waiting ? "Loading" : list ? `${count(found, "article")} listed` : ""}</p>

      <section ref={box} tabIndex={-1} aria-label="List of articles" aria-busy={waiting} className={`ar ${waiting ? "ar-old" : ""} ${picking ? "ar-picking" : ""} ${sorting ? "ar-sorting" : ""}`} onKeyDown={walk}>
        {!list ? (
          <Notice tone="bad" title="The articles could not be read" action={<Again>Try again</Again>}>The database did not answer. Nothing is lost.</Notice>
        ) : !left.length && (!found || !rows.length) ? (
          <Nothing state={state} library={list.library} go={go} />
        ) : (
          <div className="ar-list">
            <div className={`ar-cols ${state.status === "live" || state.status === "draft" ? "ar-same" : ""}`}>
              <label className="ar-check">
                <input type="checkbox" checked={picked.length > 0 && picked.length === left.length} ref={(el) => { if (el) el.indeterminate = picked.length > 0 && picked.length < left.length; }} onChange={pickAll} aria-label="Choose all on this page" />
                <span aria-hidden="true">All {left.length} on this page</span>
              </label>
              <span className="ar-col-t">Article</span>
              {sorting
                ? unsorted > 1 && (
                  <div className="ar-all">
                    <Menu label="Category for all" icon="folder" small text={`Give all ${unsorted} the same category`}>
                      {CATEGORY_LABELS.map((c) => <button key={c} type="button" onClick={() => void work.setAllCategories(unsorted, c)}>{c}</button>)}
                    </Menu>
                  </div>
                )
                : <><span className="ar-col-v">Views</span><span>Date</span><span className="ar-col-s">Status</span></>}
            </div>
            <ul>
              {rows.map((r) => (
                <Row key={r.id} row={r} state={state} order={orderOf(state)} work={work}
                  chosen={chosen.has(r.id)} leaving={leaving.has(r.id)} picking={picking} current={sorting && now?.id === r.id}
                  onPick={pick} onSort={sorting ? sort : undefined} onHere={setAt} />
              ))}
            </ul>
          </div>
        )}

        {list && list.pages > 1 && (
          <nav className="adm-pager ar-pager" aria-label="Pages">
            <span className="num">{from.toLocaleString("en")} to {(from + rows.length - 1).toLocaleString("en")} of {inTab(list.counts, state.status).toLocaleString("en")}</span>
            <div>
              {state.page > 1 && <To className={`${btn("", true)} prev`} from={asked} change={{ page: state.page - 1 }} go={turn}><Icon name="back" size={16} />Previous</To>}
              <ol>
                {pageNumbers(state.page, list.pages).map((n, i) => (
                  <li key={n ?? `gap${i}`}>{n ? <To from={asked} change={{ page: n }} go={turn} current={n === asked.page} label={`Page ${n}`}>{n}</To> : <span aria-hidden="true">…</span>}</li>
                ))}
              </ol>
              {state.page < list.pages && <To className={`${btn("", true)} next`} from={asked} change={{ page: state.page + 1 }} go={turn}>Next<Icon name="next" size={16} /></To>}
            </div>
          </nav>
        )}

        {(picked.length > 0 || picking) && list && total(list.library) > 0 && (
          <div className="ar-bar" role="group" aria-label="With the chosen articles">
            <b className="num" role="status">{picked.length ? `${picked.length} chosen` : "Choose some articles"}</b>
            {picked.length > 0 && (
              <div className="do">
                <Button look="quiet" small icon="live" {...does("publish", () => work.publish(picked))}>Publish</Button>
                <Button look="quiet" small icon="ban" {...does("offline", () => work.takeOffline(picked))}>Take offline</Button>
                <Menu label="Category" icon="folder" text="Category" small up busy={doing === "category"}>
                  {CATEGORY_LABELS.map((c) => <button key={c} type="button" disabled={!!doing} onClick={() => void order("category", () => work.setCategory(picked, c))}>{c}</button>)}
                  <hr />
                  <button type="button" disabled={!!doing} onClick={() => void order("category", () => work.setCategory(picked, null))}>No category</button>
                </Menu>
                <Button look="quiet" small icon="trash" className="ar-del" {...does("delete", () => work.remove(picked))}>Delete</Button>
              </div>
            )}
            <Button look="quiet" small icon="close" className="ar-clear" onClick={clear}>{picked.length ? "Clear" : "Done"}</Button>
          </div>
        )}
      </section>
    </>
  );
}
