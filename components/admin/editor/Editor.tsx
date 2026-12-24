"use client";
// The article editor: one bar, the writing, and everything about the article beside it.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Icon from "@/components/admin/Icon";
import Menu from "@/components/admin/Menu";
import Modal from "@/components/admin/Modal";
import When from "@/components/admin/When";
import { Button, Status } from "@/components/admin/kit";
import { useConsole } from "@/components/admin/Console";
import { ARTICLE_STATE, articleState } from "@/lib/admin/status";
import { draftKey, formFrom, isSame, readDrafts, writeDrafts, type Draft, type Form, type Row } from "@/lib/admin/article-save";
import type { CheckItem } from "@/lib/admin/checklist";
import Details, { type Tab } from "./Details";
import Differences from "./Differences";
import { PublishWindow, ScheduleWindow } from "./Going";
import Preview from "./Preview";
import Reviews from "./Reviews";
import Versions from "./Versions";
import Writing, { Length, pressed } from "./Writing";
import { createStore, isDirty, replaceForm, useStore, type Setup, type Start, type Store } from "./store";
import { jump } from "./textarea";
import { keep, useSaving, type Verdict } from "./useSaving";

type View = "write" | "details" | "split" | "preview";
type Window = "publish" | "schedule" | "versions" | "reviews" | null;

const NEVER = () => () => {};

/** A choice that this browser remembers, such as writing with the preview beside. */
function useRemembered(key: string): [string | null, (v: string) => void] {
  const kept = useSyncExternalStore(NEVER, () => { try { return localStorage.getItem(key); } catch { return null; } }, () => null);
  return [kept, (v) => { try { localStorage.setItem(key, v); } catch { /* only a convenience */ } }];
}

/** Writes what is typed into this browser's storage, soon after it is typed and before the page goes. */
function useKeeping(store: Store) {
  useEffect(() => {
    const { slot, base } = store.get();
    const empty = (f: Form) => !f.title.trim() && !f.content.trim() && !f.excerpt.trim() && !f.tldr.trim();
    let raw: string | null = null;
    try { raw = localStorage.getItem(draftKey(slot)); } catch { /* the first write will say so */ }
    const offers = readDrafts(raw).filter((d) => !isSame(d.form, base) && !empty(d.form));
    if (offers.length) store.set({ offers });
    else if (raw) keep(slot, null);

    let timer: ReturnType<typeof setTimeout> | undefined;
    let { form: last, offers: waiting } = store.get();
    const write = () => {
      clearTimeout(timer);
      timer = undefined;
      const s = store.get();
      const done = keep(s.slot, writeDrafts([...(isDirty(s) ? [{ form: s.form, at: Date.now() }] : []), ...s.offers]));
      if (s.kept !== (done || "no")) store.set({ kept: done || "no" });
    };
    const off = store.subscribe(() => {
      const s = store.get();
      if (s.form === last && s.offers === waiting) return;
      last = s.form;
      waiting = s.offers;
      timer ??= setTimeout(write, 800);
    });
    const now = () => { if (timer) write(); };
    window.addEventListener("pagehide", now);
    document.addEventListener("visibilitychange", now);
    return () => {
      now();
      off();
      window.removeEventListener("pagehide", now);
      document.removeEventListener("visibilitychange", now);
    };
  }, [store]);
}

export default function Editor({ setup, start, path }: { setup: Setup; start: Start; path: string }) {
  const [store] = useState(() => createStore(start));
  const tools = useConsole();
  const { toast, ask, guard, go } = tools;
  const area = useRef<HTMLTextAreaElement>(null);
  const side = useRef<HTMLElement>(null);
  const row = useStore(store, (s) => s.row);
  const busy = useStore(store, (s) => s.busy);
  const dirty = useStore(store, isDirty);
  const offers = useStore(store, (s) => s.offers);
  const failed = useStore(store, (s) => s.failed);

  const [liked, like] = useRemembered("_lb_editor_view");
  const [chosen, setView] = useState<View | null>(null);
  const view = chosen ?? (liked === "split" ? "split" : "write");
  const [narrow, setNarrow] = useState(false);
  const [focus, setFocus] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [tab, setTab] = useState<Tab>("details");
  const [open, setOpen] = useState<Window>(null);
  const [looking, setLooking] = useState<Draft | null>(null);
  const [clash, setClash] = useState<{ theirs: Row; answer: (v: Verdict) => void } | null>(null);
  const [comparing, setComparing] = useState(false);

  useKeeping(store);
  // The history can also change the address under an open editor, to that of another article
  // which began on this page. Its text has to come from the server.
  useEffect(() => {
    const id = path.split("/")[3];
    if (id && id !== store.get().row?.id) location.reload();
  }, [path, store]);
  useEffect(() => {
    guard(dirty);
    if (!dirty) return;
    const stay = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", stay);
    return () => { window.removeEventListener("beforeunload", stay); guard(false); };
  }, [dirty, guard]);

  const show = (v: View) => {
    setView(v);
    setDrawer(false);
    if (v === "split" || v === "write") like(v);
    // Each view begins where it is read from. Coming back to the text goes back to the caret.
    if (v === "write" && area.current?.selectionStart) requestAnimationFrame(() => { if (area.current) jump(area.current, area.current.selectionStart); });
    else window.scrollTo({ top: 0 });
  };
  /** Goes to a field, bringing out the part of the page it is on. */
  const reach = useCallback((id: string, part: "text" | "details") => {
    if (part === "text") {
      setView((v) => (v === "split" ? v : matchMedia("(min-width: 901px)").matches && v === null ? v : "write"));
      setDrawer(false);
    } else {
      setTab("details");
      setView((v) => (matchMedia("(max-width: 900px)").matches ? "details" : v));
      setDrawer(true);
    }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = document.getElementById(id);
      const field = el?.matches("input, textarea") ? el : el?.querySelector<HTMLElement>("button, input");
      field?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
    }));
  }, []);
  const onProblem = useCallback((field: "title" | "slug") => { setOpen(null); reach(field === "title" ? "ed-title" : "ed-slug", field === "title" ? "text" : "details"); }, [reach]);
  const settle = useCallback((theirs: Row) => new Promise<Verdict>((answer) => setClash({ theirs, answer })), []);
  const { save, remove } = useSaving(store, tools, onProblem, settle);

  const onField = (id: CheckItem["id"]) => {
    if (id === "title" || id === "excerpt") reach(`ed-${id}`, "text");
    else if (id === "content" || id === "headings") reach("ed-text", "text");
    else reach({ summary: "ed-summary", category: "ed-category", tags: "ed-tags", slug: "ed-slug" }[id], "details");
  };
  const onJump = (at: number) => {
    if (view !== "split") setView("write");
    setDrawer(false);
    requestAnimationFrame(() => requestAnimationFrame(() => { if (area.current) jump(area.current, at); }));
  };

  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (pressed(e, "Ctrl+S")) {
        e.preventDefault();
        if (!document.querySelector("dialog[open]")) void save("save", { quiet: true });
      } else if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("dialog[open]")) {
        if (drawer) setDrawer(false);
        else setFocus(false);
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [save, drawer]);
  useEffect(() => { if (drawer) side.current?.focus({ preventScroll: true }); }, [drawer]);

  const state = row ? articleState(row) : "draft";
  const restore = (d: Draft) => {
    const before = store.get().offers;
    const back = replaceForm(store, d.form);
    store.set({ offers: before.filter((x) => x !== d) });
    setLooking(null);
    toast("Your changes are back in the editor. Save to keep them.", "ok", { label: "Undo", run: () => { back(); store.set({ offers: before }); } });
  };
  const throwAway = (d: Draft) => {
    const before = store.get().offers;
    store.set({ offers: before.filter((x) => x !== d) });
    setLooking(null);
    toast("Thrown away.", "ok", { label: "Undo", run: () => store.set({ offers: before }) });
  };
  const takeOffline = async () => {
    if (await ask({
      title: "Take this article offline?", yes: "Take offline", danger: true,
      body: `Readers who open it get “not found”, and it leaves every list. It becomes a draft that you can publish again at any time.${dirty ? " Your latest changes are saved with it." : ""}`,
    })) void save("draft");
  };
  const erase = async () => {
    if (!(await ask({
      title: "Delete this article?", yes: "Delete article", danger: true,
      body: `“${row?.title}” goes for good, with its earlier versions, its comments and its visits.${row?.published ? " To only hide it from readers, take it offline instead." : ""}`,
    }))) return;
    if (!(await remove())) return;
    guard(false);
    toast("Article deleted.");
    go("/admin/articles");
  };
  const startAgain = async () => {
    if (!(await ask({ title: "Throw this text away?", body: "It was never saved, so it is gone for good.", yes: "Throw away", danger: true }))) return;
    const back = replaceForm(store, store.get().base);
    toast("Thrown away.", "ok", { label: "Undo", run: back });
  };
  const review = async () => {
    if (dirty && !row?.published) {
      if (!(await ask({ title: "Save before you send it?", body: "Reviewers read the saved text, and your latest changes are not in it yet.", yes: "Save and go on" })) || !(await save("save"))) return;
    }
    setOpen("reviews");
  };

  const working = (m: string) => busy === m;
  const views: [View, string, string, "write" | "settings" | "split" | "eye"][] = [["write", "Write", "", "write"], ["details", "Details", "phone", "settings"], ["split", "Side by side", "wide", "split"], ["preview", "Preview", "", "eye"]];

  return (
    <div className="ed adm-wide" data-view={view} data-focus={focus || undefined} data-drawer={drawer || undefined}>
      <h1 className="adm-vh">{row ? `Edit: ${row.title}` : "Write an article"}</h1>
      <div className="ed-bar">
        <Link className="ed-back" href="/admin/articles" aria-label="Back to all articles"><Icon name="back" size={18} /><span>Articles</span></Link>
        <Standing store={store} />
        <div className="adm-seg ed-views" role="group" aria-label="View">
          {views.map(([key, label, only, icon]) => (
            <button key={key} type="button" className={only} aria-pressed={view === key} aria-label={label} onClick={() => show(key)}><Icon name={icon} size={16} /><span>{label}</span></button>
          ))}
        </div>
        <div className="ed-side-buttons">
          <Button look="quiet" icon="settings" className="ed-open" label={drawer ? "Close the details" : "Open the details"} aria-expanded={drawer} aria-controls="ed-side" onClick={() => setDrawer(!drawer)} />
          <Button look="quiet" icon="expand" className="ed-focus" label={focus ? "Show the menu and the details" : "Only the text"} aria-pressed={focus} onClick={() => { setFocus(!focus); setDrawer(false); }} />
        </div>
        <div className="ed-do">
          {state === "draft" && (
            <>
              <Button busy={working("save")} disabled={!!busy} onClick={() => save("save")}>Save draft</Button>
              <span className="ed-both">
                <Button look="primary" busy={working("publish") || working("schedule")} disabled={!!busy} onClick={() => setOpen("publish")}>Publish</Button>
                <Menu look="primary" icon="down" label="Other ways to publish"><button type="button" onClick={() => setOpen("schedule")}><Icon name="clock" />Schedule</button></Menu>
              </span>
            </>
          )}
          {(state === "scheduled" || state === "overdue") && (
            <span className="ed-both">
              <Button look="primary" busy={!!busy && busy !== "delete"} disabled={!!busy} onClick={() => save("save")}>Save changes</Button>
              <Menu look="primary" icon="down" label="More about its time">
                <button type="button" onClick={() => setOpen("publish")}><Icon name="live" />Publish now</button>
                <button type="button" onClick={() => setOpen("schedule")}><Icon name="clock" />Change the time</button>
                <button type="button" onClick={() => save("draft")}><Icon name="draft" />Back to draft</button>
              </Menu>
            </span>
          )}
          {state === "live" && <Button look="primary" busy={!!busy && busy !== "delete"} disabled={!!busy} onClick={() => save("save")}>Update</Button>}
        </div>
        <Menu label="More">
          {row ? (
            <>
              <button type="button" onClick={() => setOpen("versions")}><Icon name="history" />Versions</button>
              <button type="button" onClick={review}><Icon name="send" />Send for review</button>
              <button type="button" onClick={() => go(`/admin/write?copy=${row.id}`)}><Icon name="copy" />Make a copy</button>
              {row.published && <a href={`/p/${row.slug}`} target="_blank" rel="noopener"><Icon name="out" />Open on the site</a>}
              <hr />
              {row.published && <button type="button" onClick={takeOffline}><Icon name="ban" />Take offline</button>}
              <button type="button" className="danger" onClick={erase}><Icon name="trash" />Delete</button>
            </>
          ) : <button type="button" className="danger" disabled={!dirty} onClick={startAgain}><Icon name="trash" />Throw this text away</button>}
        </Menu>
      </div>

      <div className="ed-desk">
        <div className="ed-write" hidden={view === "preview"}>
          <div className="ed-column">
            {offers[0] && (
              <div className="adm-notice info ed-offer" role="status">
                <Icon name="history" size={18} />
                <div><p>You have changes from <When at={new Date(offers[0].at || 0).toISOString()} as="ago" /> that were not saved.</p></div>
                <span className="adm-actions">
                  <Button small look="quiet" onClick={() => setLooking(offers[0])}>See what differs</Button>
                  <Button small look="quiet" onClick={() => throwAway(offers[0])}>Throw away</Button>
                  <Button small onClick={() => restore(offers[0])}>Restore</Button>
                </span>
              </div>
            )}
            <Writing store={store} area={area} visible={view !== "preview" && view !== "details"} />
            <Length store={store} />
          </div>
        </div>
        {(view === "split" || view === "preview") && (
          <div className="ed-show">
            {view === "preview" && (
              <div className="adm-seg ed-width" role="group" aria-label="Width of the preview">
                <button type="button" aria-pressed={!narrow} onClick={() => setNarrow(false)}><Icon name="device" size={16} />Computer</button>
                <button type="button" aria-pressed={narrow} onClick={() => setNarrow(true)}><Icon name="phone" size={16} />Phone</button>
              </div>
            )}
            <Preview store={store} area={area} view={view} narrow={narrow && view === "preview"} />
          </div>
        )}
        <aside className="ed-side" id="ed-side" ref={side} tabIndex={-1} aria-label="Details">
          <Button small look="quiet" icon="close" className="ed-shut" label="Close the details" onClick={() => setDrawer(false)} />
          <Details store={store} setup={setup} area={area} tab={tab} onTab={setTab} onJump={onJump} onField={onField} onSchedule={() => setOpen("schedule")} />
        </aside>
      </div>

      {failed && (
        <div className="adm-notice bad ed-failed" role="alert">
          <Icon name="bad" size={18} />
          <div><p>{failed.says}{failed.signedOut && <> <a className="adm-link" href="/admin/login" target="_blank" rel="noopener">Sign in again</a>, then save.</>}</p></div>
          <Button small look="quiet" icon="close" label="Close" onClick={() => store.set({ failed: null })} />
        </div>
      )}

      <PublishWindow open={open === "publish"} onClose={() => setOpen(null)} store={store} setup={setup} onMissing={(id) => { setOpen(null); onField(id); }} onPublish={(readers) => { setOpen(null); void save("publish", { readers }); }} />
      <ScheduleWindow open={open === "schedule"} onClose={() => setOpen(null)} store={store} setup={setup} onSchedule={(at) => { setOpen(null); void save("schedule", { at }); }} />
      {row && <Reviews open={open === "reviews"} onClose={() => setOpen(null)} articleId={row.id} />}
      {row && <Earlier store={store} id={row.id} open={open === "versions"} onClose={() => setOpen(null)} toast={toast} />}

      {looking && (
        <Differences open onClose={() => setLooking(null)} title="What was not saved" before={store.get().form} after={looking.form} names={["the editor now", "the unsaved text"]} footer={
          <><Button look="quiet" onClick={() => throwAway(looking)}>Throw away</Button><Button look="primary" onClick={() => restore(looking)}>Restore</Button></>
        } />
      )}

      {clash && (
        <>
          <Modal open={!comparing} onClose={() => { if (!comparing) { clash.answer(null); setClash(null); } }} title="It was changed somewhere else" width={520} footer={
            <>
              <Button look="quiet" autoFocus onClick={() => setComparing(true)}>See what differs</Button>
              <Button onClick={() => { clash.answer("theirs"); setClash(null); }}>Open the other text</Button>
              <Button look="primary" onClick={() => { clash.answer("mine"); setClash(null); }}>Save mine</Button>
            </>
          }>
            <p>Another tab or device saved this article <When at={clash.theirs.updated_at} as="ago" />, after you opened it here.</p>
            <p style={{ marginTop: 10 }}>Nothing is lost either way: if you save yours, the other text stays under Versions. If you open the other one, yours is kept in this browser and offered back.</p>
          </Modal>
          {comparing && <Differences open onClose={() => setComparing(false)} title="What differs" before={formFrom(clash.theirs)} after={store.get().form} names={["the other text", "yours"]} footer={<Button look="primary" onClick={() => setComparing(false)}>Back</Button>} />}
        </>
      )}
    </div>
  );
}

/** Where the article stands, and where the work on it is. */
function Standing({ store }: { store: Store }) {
  const row = useStore(store, (s) => s.row);
  const busy = useStore(store, (s) => s.busy);
  const dirty = useStore(store, isDirty);
  const kept = useStore(store, (s) => s.kept);
  const savedAt = useStore(store, (s) => s.savedAt);
  const failed = useStore(store, (s) => !!s.failed);
  const empty = useStore(store, (s) => !s.form.title && !s.form.content);
  const look = ARTICLE_STATE[row ? articleState(row) : "draft"];
  return (
    <div className="ed-standing">
      <Status tone={look.tone} icon={look.icon}>{row ? look.label : "New"}</Status>
      <span aria-live="polite">
        {busy ? (busy === "delete" ? "Deleting" : "Saving")
          : failed ? "Not saved"
            : dirty ? (kept === "no" ? "Not saved, and this browser can’t keep it" : kept ? "Kept in this browser, not saved yet" : "Not saved yet")
              : savedAt ? <>Saved <When at={new Date(savedAt).toISOString()} as="ago" /></>
                : row ? "No unsaved changes" : empty ? "Nothing written yet" : "Not saved yet"}
      </span>
    </div>
  );
}

function Earlier({ store, id, open, onClose, toast }: { store: Store; id: string; open: boolean; onClose: () => void; toast: ReturnType<typeof useConsole>["toast"] }) {
  const form = useStore(store, (s) => (open ? s.form : null));
  const current = form ?? store.get().form;
  return (
    <Versions open={open} onClose={onClose} articleId={id} current={current} onRestore={(v) => {
      const back = replaceForm(store, { ...store.get().form, title: v.title, excerpt: v.excerpt, content: v.content, tags: v.tags });
      onClose();
      toast(`Version ${v.number} is in the editor. Save to keep it.`, "ok", { label: "Undo", run: back });
    }} />
  );
}
