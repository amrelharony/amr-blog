"use client";
// The article being written. It lives outside React's state so that a key pressed in the
// text redraws only what shows that text, never the whole page.
import { useEffect, useState, useSyncExternalStore } from "react";
import { slugify } from "@/lib/format";
import { changed, followsTitle, isSame, wasSeen, type Draft, type Form, type Mode, type Row } from "@/lib/admin/article-save";
import type { Verdict } from "@/lib/admin/health";

export interface Series { name: string; parts: number[] }

/** What the page around the text needs from the server. */
export interface Setup {
  series: Series[];
  /** Tags to choose from, the most used first. */
  tags: string[];
  /** Whether the keys for AI, for the hourly job and for email are set. */
  ai: boolean;
  cron: boolean;
  email: boolean;
  /** How the job that posts to LinkedIn is doing. Arrives later, since GitHub has to be asked. */
  linkedin: Promise<Verdict>;
}

export interface Start {
  row: Row | null;
  form: Form;
  /** Names the place in this browser where unsaved text is kept, for an article that has no id yet. */
  slot: string;
  /** When it was last saved, where that is known. */
  savedAt: string | null;
  /** How many readers got an email about it; null when none went out or it can't be told. */
  told: number | null;
}

export interface State {
  form: Form;
  /** When something was last typed, in milliseconds. */
  typedAt: number;
  /** The article as stored, and the same as a form: what "changed" is measured against. */
  row: Row | null;
  base: Form;
  slot: string;
  savedAt: number | null;
  told: number | null;
  /** What a save has sent, until its answer is here, which can get lost. `first` when that publishes it for the first time, so that its readers are still to be told. */
  sent: { form: Form; first: boolean } | null;
  /** Readers have had it, so its date and its address stay unless told otherwise. */
  seen: boolean;
  busy: Mode | "delete" | null;
  /** Whether what is typed is also in this browser's storage; "no" when the browser refuses. */
  kept: boolean | "no";
  failed: { says: string; signedOut: boolean } | null;
  problems: { title?: string; slug?: string };
  /** Older texts of this article that wait to be restored or thrown away. */
  offers: Draft[];
  /** The address goes along with the title. */
  follow: boolean;
  /** The texts found when the editor opened, with those since restored or thrown away. */
  shown: Draft[];
  /** The id that a new article gets here. It also tells this editor's texts from those of other tabs. */
  me: string;
}

export interface Store {
  get: () => State;
  set: (patch: Partial<State>) => void;
  subscribe: (heard: () => void) => () => void;
}

export function createStore(start: Start): Store {
  const seen = wasSeen(start.row, start.told);
  let state: State = {
    form: start.form, typedAt: 0, base: start.form, row: start.row, slot: start.slot, savedAt: start.savedAt ? Date.parse(start.savedAt) : null, told: start.told, sent: null, seen,
    busy: null, kept: false, failed: null, problems: {}, offers: [], follow: followsTitle(seen, start.form), shown: [], me: crypto.randomUUID(),
  };
  const all = new Set<() => void>();
  return {
    get: () => state,
    set: (patch) => {
      state = { ...state, ...patch };
      all.forEach((heard) => heard());
    },
    subscribe: (heard) => {
      all.add(heard);
      return () => { all.delete(heard); };
    },
  };
}

export const isDirty = (s: State) => !isSame(s.form, s.base);

/** Types into the form. */
export function edit(store: Store, patch: Partial<Form>) {
  const s = store.get();
  const form = { ...s.form, ...patch };
  if (patch.title !== undefined && patch.slug === undefined && s.follow) form.slug = slugify(patch.title);
  const problems = (patch.title !== undefined && s.problems.title) || (form.slug !== s.form.slug && s.problems.slug)
    ? { ...s.problems, ...(patch.title !== undefined && { title: undefined }), ...(form.slug !== s.form.slug && { slug: undefined }) } : s.problems;
  store.set({ form, typedAt: Date.now(), problems, kept: s.kept === "no" ? "no" : false });
}

/**
 * What is in the editor, as a text that can wait, with whether a save of it has no answer yet.
 * That save may have got through, so what was changed back since then counts as typed too.
 */
export const held = (s: State): Draft => ({
  form: s.form, at: s.typedAt, by: s.me, fields: [...new Set([...changed(s.base, s.form), ...(s.sent ? changed(s.sent.form, s.form) : [])])],
  ...(s.sent && { sent: s.sent.first ? "first" : "yes", ...(s.seen && { seen: true }) }),
});

/** The same, only when it is not saved. */
export const typed = (s: State): Draft[] => (isDirty(s) ? [held(s)] : []);

/**
 * Puts a whole form in place, as after a restore. `offers` are the texts that wait from then on;
 * what was typed joins them unless told otherwise. Returns the way back.
 */
export function replaceForm(store: Store, form: Form, offers?: Draft[]): () => void {
  const was = store.get(), waiting = offers ?? [...typed(was), ...was.offers];
  store.set({ form, typedAt: Date.now(), follow: followsTitle(was.seen, form), kept: false, problems: {}, offers: waiting });
  return () => {
    const now = store.get(); // what was typed since then waits too, and so does what was set aside since
    store.set({ form: was.form, typedAt: was.typedAt, follow: was.follow, kept: false, offers: [...(isSame(now.form, form) ? [] : typed(now)), ...now.offers.filter((d) => !waiting.includes(d)), ...was.offers.map((d) => again(was, d))] });
  };
}

/** A text that is offered once more. The browser may have dropped it by then, so this editor keeps it from now on. */
export const again = (s: State, d: Draft): Draft => ({ ...d, by: s.me });

/** Reads one thing from the store. `pick` has to give the same value as long as nothing changed. */
export function useStore<T>(store: Store, pick: (s: State) => T): T {
  const read = () => pick(store.get());
  return useSyncExternalStore(store.subscribe, read, read);
}

/** The same, a moment after typing has paused, for what takes longer to work out. */
export function useSettled<T>(store: Store, pick: (s: State) => T, wait = 300): T {
  const [value, setValue] = useState(() => pick(store.get()));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = pick(store.get());
    const off = store.subscribe(() => {
      const next = pick(store.get());
      if (next === last) return;
      last = next;
      clearTimeout(timer);
      timer = setTimeout(() => setValue(() => last), wait);
    });
    return () => { off(); clearTimeout(timer); };
    // `pick` is a plain function of the state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, wait]);
  return value;
}
