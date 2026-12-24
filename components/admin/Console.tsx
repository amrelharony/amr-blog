"use client";
// The console's frame: the menu at the side, the bars on phones, the finder, and
// what every page can call on: a passing message, a question, a guard on unsaved work.
import { Suspense, createContext, use, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getBrowserClient } from "@/lib/supabase/browser";
import { NAV, NAV_ITEMS, isHere } from "@/lib/admin/nav";
import Icon, { type IconName } from "./Icon";
import Seal from "./Seal";
import Modal, { useTopWindow } from "./Modal";
import Finder from "./Finder";
import ThemePicker from "./ThemePicker";
import { Button } from "./kit";

type ToastTone = "ok" | "warn" | "bad" | "info";
interface Toast { id: number; tone: ToastTone; text: ReactNode; action?: { label: string; run: () => void } }

export interface Question {
  title: string;
  body?: ReactNode;
  /** The word on the button that goes ahead. Name what it does. */
  yes: string;
  no?: string;
  danger?: boolean;
  /** Has to be typed before going ahead, for what cannot be undone. */
  type?: string;
}

interface ConsoleTools {
  /** A passing message. Bad news stays until it is closed. */
  toast: (text: ReactNode, tone?: ToastTone, action?: Toast["action"]) => void;
  /** Asks before something that matters. False when it was called off. */
  ask: (question: Question) => Promise<boolean>;
  /** While set, leaving the page asks first. */
  guard: (on: boolean) => void;
  /** Goes to another page, asking first when there is unsaved work. */
  go: (href: string) => void;
}

const Ctx = createContext<ConsoleTools | null>(null);

export function useConsole(): ConsoleTools {
  const tools = useContext(Ctx);
  if (!tools) throw new Error("useConsole is only for pages inside the console");
  return tools;
}

/** What an Undo is bringing back, and what had the focus when it was pressed. A list can go and come in between, so it is kept here. */
let coming: { id: string; from: Element | null } | null = null;
/** For a list whose actions can be undone: call the result as the Undo starts, and what it brings back gets the focus, unless that has moved on or somebody is typing. */
export function useComeback(find: (id: string) => HTMLElement | null | undefined) {
  useEffect(() => {
    const was = coming, to = was && find(was.id), held = document.activeElement;
    if (!to) return;
    coming = null;
    if (held !== document.body && (held !== was.from || held?.matches("textarea"))) return;
    to.focus({ preventScroll: true });
    if (to.matches(":focus-visible")) to.scrollIntoView({ block: "nearest" });
  });
  return (id: string) => { coming = { id, from: document.activeElement }; };
}

export interface Badges { comments: number; health: number }

const TONE_ICON: Record<ToastTone, IconName> = { ok: "live", warn: "warn", bad: "bad", info: "info" };

/** Whether an address is another page. A new article and a copy of one share the path. */
const leaves = (to: { pathname: string; search: string }) => to.pathname + to.search !== location.pathname + location.search;

/** How many things wait behind a menu item. Arrives after the page itself, which does not wait for it. */
function Badge({ kind, from }: { kind: keyof Badges; from: Promise<Badges> }) {
  const n = use(from)[kind];
  if (!n) return null;
  return <span className="adm-badge" aria-label={kind === "comments" ? `${n} waiting` : `${n} to look at`}>{n > 99 ? "99+" : n}</span>;
}

/** The passing messages, in a corner above everything else. */
function Shelf({ toasts, drop }: { toasts: Toast[]; drop: (id: number) => void }) {
  const shelf = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = shelf.current;
    if (!el?.showPopover || !el.isConnected) return;
    if (el.matches(":popover-open")) el.hidePopover();
    if (toasts.length) el.showPopover();
  }, [toasts.length]);
  /** Where the focus was before it came here. */
  const from = useRef<HTMLElement | null>(null);
  /** The pressed button goes away with its message, so the focus goes back first. What an action takes away finds its own next place. */
  const leave = (t: Toast, action?: () => void) => {
    const el = shelf.current;
    if (el?.contains(document.activeElement)) {
      const next = [...el.querySelectorAll<HTMLElement>("[data-shut]")].find((b) => b.dataset.shut !== String(t.id));
      const to = from.current?.isConnected && !from.current.closest("[inert]") ? from.current
        : action ? null : next ?? (el.closest("dialog") ?? document).querySelector<HTMLElement>("[data-autofocus], #main-content, dialog button");
      to?.focus({ preventScroll: true });
    }
    action?.();
    drop(t.id);
  };
  return (
    <div className="adm-toasts" ref={shelf} popover="manual" aria-live="polite" onFocus={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) from.current = e.relatedTarget as HTMLElement | null; }}>
      {toasts.map((t) => (
        <div key={t.id} className={`adm-notice ${t.tone}`}>
          <Icon name={TONE_ICON[t.tone]} size={18} />
          <div>{t.text}{t.action && <> <button type="button" className="do" onClick={() => leave(t, t.action?.run)}>{t.action.label}</button></>}</div>
          <button type="button" aria-label="Close" data-shut={t.id} onClick={() => leave(t)}><Icon name="close" size={16} /></button>
        </div>
      ))}
    </div>
  );
}

export default function Console({ badges, children }: { badges: Promise<Badges>; children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [more, setMore] = useState(false);
  const [finding, setFinding] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [question, setQuestion] = useState<(Question & { done: (yes: boolean) => void }) | null>(null);
  const [typed, setTyped] = useState("");
  const guarded = useRef(false);
  const seq = useRef(0);
  const top = useTopWindow();

  const drop = useCallback((id: number) => setToasts((all) => all.filter((t) => t.id !== id)), []);
  const toast = useCallback<ConsoleTools["toast"]>((text, tone = "ok", action) => {
    const id = ++seq.current;
    setToasts((all) => [...all.slice(-2), { id, tone, text, action }]);
    // While somebody is in it with the keyboard it stays, or the focus would go away with it.
    const pass = () => { if (document.activeElement?.closest(".adm-toasts")) setTimeout(pass, 1000); else drop(id); };
    if (tone !== "bad") setTimeout(pass, action ? 9000 : 5000);
  }, [drop]);
  const ask = useCallback<ConsoleTools["ask"]>((q) => new Promise((done) => {
    setTyped("");
    setQuestion({ ...q, done });
  }), []);
  const guard = useCallback((on: boolean) => { guarded.current = on; }, []);
  const go = useCallback(async (href: string) => {
    if (guarded.current && leaves(new URL(href, location.href))) {
      if (!(await ask({ title: "Leave without saving?", body: "Your changes stay in this browser and are offered again when you come back to this page.", yes: "Leave", no: "Stay here" }))) return;
      guarded.current = false;
    }
    router.push(href);
  }, [ask, router]);
  const tools = useMemo(() => ({ toast, ask, guard, go }), [toast, ask, guard, go]);

  const answer = (yes: boolean) => {
    question?.done(yes);
    setQuestion(null);
  };

  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k" && !e.defaultPrevented) {
        e.preventDefault();
        if (!e.repeat) setFinding((on) => !on);
      }
    };
    // A link pressed while there is unsaved work asks before it leaves.
    const links = (e: MouseEvent) => {
      if (!guarded.current || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.origin !== location.origin || !leaves(a)) return;
      e.preventDefault();
      e.stopPropagation();
      setMore(false);
      go(a.pathname + a.search + a.hash);
    };
    window.addEventListener("keydown", keys);
    document.addEventListener("click", links, true);
    return () => {
      window.removeEventListener("keydown", keys);
      document.removeEventListener("click", links, true);
    };
  }, [go]);

  const signOut = async () => {
    if (guarded.current && !(await ask({ title: "Sign out without saving?", body: "Your changes stay in this browser.", yes: "Sign out", no: "Stay here" }))) return;
    guarded.current = false;
    await getBrowserClient().auth.signOut();
    router.push("/admin/login");
    router.refresh();
  };

  const badge = (kind?: keyof Badges) => kind && <Suspense fallback={null}><Badge kind={kind} from={badges} /></Suspense>;
  const menu = (
    <nav className="adm-nav" aria-label="Console">
      {NAV.map((group) => (
        <div key={group.title} role="group" aria-label={group.title || undefined}>
          {group.title && <h2>{group.title}</h2>}
          {group.items.map((item) => (
            <Link key={item.href} href={item.href} aria-current={isHere(item, path) ? "page" : undefined} onClick={() => setMore(false)}>
              <Icon name={item.icon} />{item.label}{badge(item.badge)}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
  const foot = (
    <div className="adm-side-foot">
      <ThemePicker />
      <a href="/" target="_blank" rel="noopener"><Icon name="out" />Open the site</a>
      <button type="button" onClick={signOut}><Icon name="exit" />Sign out</button>
    </div>
  );
  const brand = (
    <Link className="adm-brand" href="/admin">
      <Seal /><span><b>Fintech Bilinguals</b><span>Console</span></span>
    </Link>
  );
  const tab = (href: string) => {
    const item = NAV_ITEMS.find((i) => i.href === href)!;
    return (
      <Link href={href} aria-current={isHere(item, path) && path !== "/admin/write" ? "page" : undefined}>
        <Icon name={item.icon} size={22} />{item.label}{badge(item.badge)}
      </Link>
    );
  };

  return (
    <Ctx.Provider value={tools}>
      <div className="adm-shell">
        <aside className="adm-side">
          {brand}
          <button type="button" className="adm-find" onClick={() => setFinding(true)}><Icon name="search" size={17} />Find anything<kbd>Ctrl K</kbd></button>
          {menu}
          {foot}
        </aside>
        <div style={{ minWidth: 0 }}>
          <header className="adm-top">
            {brand}
            <Button look="quiet" icon="search" label="Find anything" onClick={() => setFinding(true)} />
          </header>
          <main className="adm-page" id="main-content" tabIndex={-1} style={{ outline: 0 }}>{children}</main>
        </div>
        <nav className="adm-tabbar" aria-label="Console">
          {tab("/admin")}
          {tab("/admin/articles")}
          <Link className="new" href="/admin/write" aria-current={path === "/admin/write" ? "page" : undefined}><Icon name="plus" size={22} />Write</Link>
          {tab("/admin/comments")}
          <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog">
            <Icon name="menu" size={22} />More{badge("health")}
          </button>
        </nav>
      </div>

      <Modal open={more} onClose={() => setMore(false)} title="Console" className="adm-more">
        {menu}
        {foot}
      </Modal>
      <Finder open={finding} onClose={() => setFinding(false)} go={go} />

      <Modal open={!!question} onClose={() => answer(false)} title={question?.title ?? ""} width={460} describedBy="adm-question" footer={
        <>
          <Button look="quiet" data-autofocus={question?.danger && !question.type ? "" : undefined} onClick={() => answer(false)}>{question?.no ?? "Cancel"}</Button>
          <Button look={question?.danger ? ["danger", "primary"] : "primary"} data-autofocus={question?.danger || question?.type ? undefined : ""}
            type="submit" form="adm-question" disabled={!!question?.type && typed.trim() !== question.type}>{question?.yes}</Button>
        </>
      }>
        <form id="adm-question" className="adm-stack" onSubmit={(e) => { e.preventDefault(); answer(true); }}>
          {typeof question?.body === "string" ? <p style={{ color: "var(--sub)" }}>{question.body}</p> : question?.body}
          {question?.type && (
            <label className="adm-field">
              <span className="adm-label">Type {question.type} to go ahead</span>
              <input className="adm-input" value={typed} onChange={(e) => setTyped(e.target.value)} data-autofocus autoComplete="off" />
            </label>
          )}
        </form>
      </Modal>

      {/* Two shelves: a screen reader only hears what arrives in a place that was already there. */}
      <Shelf toasts={top ? [] : toasts} drop={drop} />
      {top && createPortal(<Shelf toasts={toasts} drop={drop} />, top)}
    </Ctx.Provider>
  );
}
