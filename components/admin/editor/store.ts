"use client";
// The article being written. It lives outside React's state so that a key pressed in the
// text redraws only what shows that text, never the whole page.
import { useEffect, useState, useSyncExternalStore } from "react";
import { slugify } from "@/lib/format";
import { followsTitle, isSame, wasSeen, type Draft, type Form, type Mode, type Row } from "@/lib/admin/article-save";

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
  /** The article as stored, and the same as a form: what "changed" is measured against. */
  row: Row | null;
  base: Form;
  slot: string;
  savedAt: number | null;
  told: number | null;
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
}

export interface Store {
  get: () => State;
  set: (patch: Partial<State>) => void;
  subscribe: (heard: () => void) => () => void;
}

export function createStore(start: Start): Store {
  const seen = wasSeen(start.row, start.told);
  let state: State = {
    form: start.form, base: start.form, row: start.row, slot: start.slot, savedAt: start.savedAt ? Date.parse(start.savedAt) : null, told: start.told, seen,
    busy: null, kept: false, failed: null, problems: {}, offers: [], follow: followsTitle(seen, start.form),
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
  store.set({ form, problems, kept: s.kept === "no" ? "no" : false });
}

/** Puts a whole form in place, as after a restore. Returns the way back. */
export function replaceForm(store: Store, form: Form): () => void {
  const { form: before, follow, seen } = store.get();
  store.set({ form, follow: followsTitle(seen, form), kept: false, problems: {} });
  return () => store.set({ form: before, follow, kept: false });
}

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
