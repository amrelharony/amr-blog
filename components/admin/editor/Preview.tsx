"use client";
// The article as readers get it: the same renderer on the server, and the same styles.
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import "@/app/reader.css";
import Engraving from "@/components/Engraving";
import { Button } from "@/components/admin/kit";
import Icon from "@/components/admin/Icon";
import { fmtDate, readingTime } from "@/lib/format";
import { sentences } from "@/lib/reader/narration";
import { dateFor, slugOf } from "@/lib/admin/article-save";
import { useSettled, useStore, type Store } from "./store";
import { paragraphAt } from "./textarea";

/** Asks for the text as HTML a moment after typing has paused. An answer that comes late is dropped. */
function useRendered(store: Store, on: boolean) {
  const [html, setHtml] = useState<string | null>(null);
  const [state, setState] = useState<"ok" | "busy" | "failed" | "signed-out">("busy");
  const asked = useRef<string | null>(null);
  const seq = useRef(0);
  const run = useCallback(async () => {
    const { content } = store.get().form;
    if (content === asked.current) return;
    asked.current = content;
    const mine = ++seq.current;
    setState("busy");
    try {
      const r = await fetch("/api/admin/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content }) });
      if (mine !== seq.current) return;
      if (!r.ok) throw new Error(String(r.status));
      const made = ((await r.json()) as { html?: string }).html ?? "";
      if (mine !== seq.current) return;
      // Links open beside the editor, never in its place.
      setHtml(made.replace(/<a (?=[^>]{0,2000}href="(?!#))/g, '<a target="_blank" rel="noopener" '));
      setState("ok");
    } catch (e) {
      if (mine !== seq.current) return;
      asked.current = null;
      setState((e as Error).message === "401" ? "signed-out" : "failed");
    }
  }, [store]);
  useEffect(() => {
    if (!on) return;
    let timer: ReturnType<typeof setTimeout> | undefined = setTimeout(run, 0);
    const off = store.subscribe(() => {
      if (store.get().form.content === asked.current) return;
      clearTimeout(timer);
      timer = setTimeout(run, 450);
    });
    return () => { off(); clearTimeout(timer); };
  }, [store, on, run]);
  return { html, state, again: run };
}

const letters = (s: string) => s.toLowerCase().replace(/\[\^\w+\]|\]\([^)]*\)|[^\p{L}\p{N}]+/gu, "");

/** The part of the preview that shows a paragraph, looked for by its words, nearest to where it should be. */
function partFor(pane: HTMLElement, words: string, share: number): HTMLElement | null {
  const wanted = letters(words).slice(0, 60);
  if (wanted.length < 3) return null;
  const parts = [...pane.querySelectorAll<HTMLElement>(".lb-content :is(p, h1, h2, h3, h4, li, pre, tr)")];
  const found = parts.map((el, i) => ({ el, far: Math.abs(i / parts.length - share) })).filter(({ el }) => {
    const has = letters(el.textContent ?? "").slice(0, 60);
    return has.length > 2 && (has.startsWith(wanted.slice(0, 24)) || wanted.startsWith(has));
  });
  return found.sort((a, b) => a.far - b.far)[0]?.el ?? null;
}

/** Scrolls the preview to the paragraph under the caret, unless it is in view already. */
function bringAlong(text: HTMLTextAreaElement | null, box: HTMLElement | null) {
  if (!text || !box || !text.selectionStart || box.scrollHeight <= box.clientHeight || getComputedStyle(box).overflowY === "visible") return;
  // On an empty line, the paragraph before it is the one being gone on with.
  const at = text.value.slice(0, text.selectionStart).trimEnd().length;
  const part = partFor(box, paragraphAt(text.value, paragraphAt(text.value, text.selectionStart).trim() ? text.selectionStart : at), at / Math.max(1, text.value.length));
  if (!part) return;
  const top = part.getBoundingClientRect().top - box.getBoundingClientRect().top;
  if (top > box.clientHeight * 0.12 && top + Math.min(part.offsetHeight, 120) < box.clientHeight * 0.8) return;
  const by = top - box.clientHeight * 0.3;
  const calm = Math.abs(by) > box.clientHeight * 1.5 || matchMedia("(prefers-reduced-motion: reduce)").matches;
  box.scrollTo({ top: box.scrollTop + by, behavior: calm ? "auto" : "smooth" });
}

export default function Preview({ store, area, view, narrow }: {
  store: Store;
  area: RefObject<HTMLTextAreaElement | null>;
  view: string;
  /** As on a phone. */
  narrow: boolean;
}) {
  const pane = useRef<HTMLDivElement>(null);
  const on = view === "split" || view === "preview";

  const { html, state, again } = useRendered(store, on);

  // Beside the text, the preview goes along with the paragraph under the caret.
  useEffect(() => {
    if (view !== "split") return;
    const along = () => bringAlong(area.current, pane.current);
    along();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const moved = () => { if (document.activeElement !== area.current) return; clearTimeout(timer); timer = setTimeout(along, 220); };
    document.addEventListener("selectionchange", moved);
    return () => { document.removeEventListener("selectionchange", moved); clearTimeout(timer); };
  }, [view, html, area]);

  const title = useStore(store, (s) => s.form.title);
  const excerpt = useStore(store, (s) => s.form.excerpt);
  const tldr = useStore(store, (s) => s.form.tldr);
  const tags = useStore(store, (s) => s.form.tags);
  const slug = useSettled(store, (s) => slugOf(s.form), 700) || "draft";
  const date = useStore(store, ({ row, form, seen }) => {
    const at = (!row?.published && row?.scheduled_at) || undefined;
    return dateFor(row?.published ? "save" : at ? "schedule" : "publish", form, row, MINUTE(), at, seen) ?? row?.created_at ?? "";
  });
  const minutes = useSettled(store, (s) => readingTime(s.form.content));
  const points = useMemo(() => (tldr.trim() ? sentences(tldr).map(({ start, end }) => tldr.slice(start, end)) : []), [tldr]);
  const body = useMemo(() => ({ __html: html ?? "" }), [html]);

  return (
    <div ref={pane} className="ed-preview" role="region" aria-label="Preview" tabIndex={0}>
      {(state === "failed" || state === "signed-out") && (
        <div className="ed-preview-bad" role="status">
          <Icon name="warn" size={17} />
          <span>{state === "failed" ? `The preview could not be made.${html === null ? "" : " What you see may be older than the text."}` : "You were signed out, so the preview can’t be made."}</span>
          <Button small onClick={again}>Try again</Button>
        </div>
      )}
      <div className="lb-wrap rd-page ed-paper" data-narrow={narrow || undefined}>
        <article className="lb-article">
          <header className="lb-article-header">
            <Engraving className="fb-plate-article" seed={slug} />
            <h2 className="lb-article-h1">{title.trim() || <span className="ed-none">No title yet</span>}</h2>
            {excerpt.trim() && <p className={`lb-article-excerpt${points.length ? " rd-has-summary" : ""}`}>{excerpt}</p>}
            <div className="lb-article-meta"><span>By Amr Elharony</span>{date && <time dateTime={date} suppressHydrationWarning>{fmtDate(date)}</time>}<span>{minutes}</span></div>
          </header>
          <div className="rd-body"><div className="rd-column">
            {points.length > 0 && (
              <aside className="lb-tldr" aria-label="Key takeaways">
                <div className="lb-tldr-label"><i className="fa-solid fa-bolt" aria-hidden="true" /> Key takeaways</div>
                <ul className="lb-tldr-body">{points.map((p, i) => <li key={i}>{p}</li>)}</ul>
              </aside>
            )}
            {html === null
              ? state === "busy" && <p className="ed-none" role="status">Setting the text</p>
              : html.trim() ? <div className="lb-content has-dropcap" dangerouslySetInnerHTML={body} /> : <p className="ed-none">No text yet.</p>}
            {tags.length > 0 && <div className="lb-article-tags">{tags.map((t) => <span key={t} className="lb-card-tag">{t}</span>)}</div>}
          </div></div>
        </article>
      </div>
    </div>
  );
}

/** The present minute, so that asking twice in a row gives the same answer. */
const MINUTE = () => Math.floor(Date.now() / 60_000) * 60_000;
