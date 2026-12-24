"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { ensureAnonSession } from "@/lib/supabase/anon";
import { locate } from "@/lib/reader/passages";
import { READER_KEYS } from "@/lib/reader-data";
import { noteName, removedNames, setRemoved, unsetRemoved } from "@/lib/reader/removed";
import { tell } from "@/lib/companion/signals";
import { articleText, mark, unmark } from "./dom";

export const COLORS = ["yellow", "green", "blue", "pink"] as const;

/** The stored shape. lib/reader-data.ts exports and imports it, so it only ever grows. */
export interface Highlight {
  id: string;
  cloudId?: string;
  text: string;
  note: string | null;
  color: string;
  start: number;
  end: number;
  created_at: string;
}

function all(): Record<string, Highlight[]> {
  try {
    return JSON.parse(localStorage.getItem(READER_KEYS.annotations) || "{}") ?? {};
  } catch {
    return {};
  }
}
function store(articleId: string, list: Highlight[]) {
  const everything = all();
  if (list.length) everything[articleId] = list;
  else delete everything[articleId];
  try {
    localStorage.setItem(READER_KEYS.annotations, JSON.stringify(everything));
  } catch { /* full or private: the highlight lasts as long as the page */ }
}

/**
 * A reader's highlights and notes in one article. This browser's storage is what counts;
 * the copy in Supabase follows when it can.
 */
export function useHighlights(articleId: string) {
  const [list, setList] = useState<Highlight[]>([]);
  const kept = useRef<Highlight[]>([]);
  // Cloud calls run one after the other: a note may be edited or a highlight removed
  // before the first call has answered with the row's id.
  const queue = useRef(Promise.resolve());

  const keep = useCallback((next: Highlight[]) => {
    kept.current = next.slice().sort((a, b) => a.start - b.start);
    store(articleId, kept.current);
    setList(kept.current);
  }, [articleId]);

  const later = useCallback((work: () => Promise<void>) => {
    queue.current = queue.current.then(work).catch(() => { /* offline or signed out: stays local */ });
  }, []);

  const draw = useCallback(() => {
    const content = articleText();
    if (!content) return;
    const text = content.textContent ?? "";
    for (const item of kept.current) {
      if (content.querySelector(`mark[data-id="${CSS.escape(item.id)}"]`)) continue;
      const place = locate(text, item);
      if (!place) continue; // The article changed. The words stay in the reader's list.
      Object.assign(item, place);
      mark(content, place.start, place.end, item.id, item.color);
    }
  }, []);

  /** Until the row is really gone it is remembered as removed, so that it does not come back. */
  const erase = useCallback(async (cloudId: string) => {
    const name = noteName(articleId, { cloudId, start: 0, end: 0 });
    setRemoved(name);
    await ensureAnonSession();
    const { error } = await getBrowserClient().rpc("delete_annotation", { p_annotation_id: cloudId });
    if (!error) unsetRemoved(name);
  }, [articleId]);

  /** The database function only inserts, so a change takes the old row's place. */
  const push = useCallback((id: string) => later(async () => {
    const item = kept.current.find((other) => other.id === id);
    if (!item) return;
    await ensureAnonSession();
    const { data, error } = await getBrowserClient().rpc("upsert_annotation", {
      p_article_id: articleId, p_text: item.text, p_note: item.note, p_color: item.color, p_start: item.start, p_end: item.end,
    });
    if (error || !data) return;
    const old = kept.current.find((other) => other.id === id)?.cloudId ?? item.cloudId;
    if (kept.current.some((other) => other.id === id)) {
      keep(kept.current.map((other) => other.id === id ? { ...other, cloudId: data as string } : other));
      if (old && old !== data) await erase(old);
    } else {
      // Removed while the row was on its way.
      await erase(data as string);
      unsetRemoved(noteName(articleId, { start: item.start, end: item.end }));
    }
  }), [articleId, erase, keep, later]);

  const add = useCallback((passage: { text: string; start: number; end: number }, color: string): Highlight => {
    const item: Highlight = {
      id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      ...passage, note: null, color, created_at: new Date().toISOString(),
    };
    const content = articleText();
    if (content) mark(content, item.start, item.end, item.id, color);
    unsetRemoved(noteName(articleId, item));
    keep([...kept.current, item]);
    push(item.id);
    tell({ type: "highlighted" });
    return item;
  }, [articleId, keep, push]);

  const change = useCallback((id: string, patch: { note?: string | null; color?: string }) => {
    const item = kept.current.find((other) => other.id === id);
    if (!item || Object.entries(patch).every(([key, value]) => item[key as "note" | "color"] === value)) return;
    keep(kept.current.map((other) => other.id === id ? { ...other, ...patch } : other));
    document.querySelectorAll<HTMLElement>(`mark[data-id="${CSS.escape(id)}"]`).forEach((element) => {
      if (patch.color) element.dataset.color = patch.color;
    });
    push(id);
  }, [keep, push]);

  const remove = useCallback((id: string) => {
    const content = articleText();
    if (content) unmark(content, id);
    const item = kept.current.find((other) => other.id === id);
    if (!item) return;
    setRemoved(noteName(articleId, item));
    keep(kept.current.filter((other) => other.id !== id));
    const { cloudId } = item;
    if (cloudId) later(() => erase(cloudId));
  }, [articleId, erase, keep, later]);

  useEffect(() => {
    let gone = false;
    kept.current = (all()[articleId] ?? []).slice().sort((a, b) => a.start - b.start);
    draw();
    setList(kept.current);
    getBrowserClient()
      .from("reader_annotations")
      .select("id,highlighted_text,note,color,start_offset,end_offset,created_at")
      .eq("article_id", articleId)
      .then(({ data }: { data: Record<string, unknown>[] | null }) => {
        if (gone || !data?.length) return;
        const removed = removedNames();
        let learned = false;
        const news = data.filter((row) => {
          const cloudId = row.id as string, start = row.start_offset as number, end = row.end_offset as number;
          const place = noteName(articleId, { start, end });
          if (removed.has(noteName(articleId, { cloudId, start, end })) || removed.has(place)) {
            later(() => erase(cloudId).then(() => unsetRemoved(place)));
            return false;
          }
          const same = kept.current.find((item) =>
            item.cloudId === cloudId || (item.start === start && item.end === end) || item.text === row.highlighted_text);
          // Saved, but the page was closed before it heard so.
          if (same && !same.cloudId) {
            same.cloudId = cloudId;
            learned = true;
          }
          return !same;
        });
        if (!news.length && !learned) return;
        keep([...kept.current, ...news.map((row) => ({
          id: row.id as string,
          cloudId: row.id as string,
          text: row.highlighted_text as string,
          note: (row.note as string) || null,
          color: row.color as string,
          start: row.start_offset as number,
          end: row.end_offset as number,
          created_at: row.created_at as string,
        }))]);
        draw();
      }, () => {});
    return () => { gone = true; };
  }, [articleId, draw, erase, keep, later]);

  return { list, add, change, remove };
}
export type Highlights = ReturnType<typeof useHighlights>;
