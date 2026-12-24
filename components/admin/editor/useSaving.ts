"use client";
// Saving, and everything that has to happen around it.
import { useMemo } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getBrowserClient } from "@/lib/supabase/browser";
import { logActivity } from "@/lib/activity";
import { slugTakenServer } from "@/lib/queries/admin-articles";
import { refreshSite } from "@/lib/admin/refresh";
import { momentLabel } from "@/lib/admin/time";
import {
  EDITOR_COLUMNS, EMPTY, contested, draftKey, failureSays, followsTitle, formFrom, isSame, isSignedOut, laid, merged, readDrafts, rowFor, slugOf, tagsToRefresh, unmoved, verbFor, wasSeen, withOthers, writeDrafts,
  type Failure, type Form, type Mode, type Row,
} from "@/lib/admin/article-save";
import type { useConsole } from "@/components/admin/Console";
import { held, isDirty, typed, type State, type Store } from "./store";
import { keepFocus } from "./textarea";

type Tools = ReturnType<typeof useConsole>;

/** What to do when another tab or device changed the same fields in the meantime. */
export type Verdict = "mine" | "theirs" | null;

export interface SaveOptions {
  /** The time to go live, for a schedule. */
  at?: string;
  /** Without a passing message, for the shortcut that is pressed all the time. */
  quiet?: boolean;
  /** How many readers get an email when it is published now. */
  readers?: number;
}

/** Puts texts into this browser's storage, or takes the place away when there are none. */
export function keep(slot: string, value: string | null): boolean {
  try {
    if (value) localStorage.setItem(draftKey(slot), value);
    else localStorage.removeItem(draftKey(slot));
    return true;
  } catch {
    return false;
  }
}

/** Keeps what this editor holds that is not saved, and leaves alone what other tabs keep in the same place. */
export function keepOwn(slot: string, s: State): boolean {
  let raw: string | null = null;
  try { raw = localStorage.getItem(draftKey(slot)); } catch { /* keep() says so */ }
  return keep(slot, writeDrafts(withOthers(readDrafts(raw), s.me, [...(isDirty(s) || s.sent ? [held(s)] : []), ...s.offers.filter((d) => d.by === s.me)], s.shown, s.offers)));
}

const stored = (slot: string) => {
  try { return readDrafts(localStorage.getItem(draftKey(slot))); } catch { return []; }
};

/** A save whose answer got lost: the one from here, or else one from before the page was loaded again. */
const unanswered = (s: State) => (s.sent ? held(s) : stored(s.slot).find((d) => d.sent && d.by));

/** A call that nothing waits for, not even the page. False when the server did not take it. */
const post = (path: string, body: { id: string } | { pass: string[] }) =>
  fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true }).then((r) => r.ok, () => false);

/** `onProblem` and `settle` have to stay the same functions. */
export function useSaving(store: Store, { toast, ask }: Tools, onProblem: (field: "title" | "slug") => void, settle: (theirs: Row, both: (keyof Form)[]) => Promise<Verdict>) {
  return useMemo(() => {
    const sb: SupabaseClient = getBrowserClient();
    const read = (id: string) => sb.from("longform_articles").select(EDITOR_COLUMNS).eq("id", id).maybeSingle<Row>();

    /** Says why something failed and keeps everything. An ended session gets its own words. */
    const fail = async (what: string, e: Failure) => {
      const out = isSignedOut(e) || (!/fetch|network/i.test(e.message ?? "") && !(await sb.auth.getSession().catch(() => null))?.data.session);
      const says = out ? "You were signed out. Your text is kept in this browser." : `${what} ${failureSays(e)}`;
      store.set({ busy: null, failed: { says, signedOut: out } });
      return false;
    };

    /** The database answers with nothing when the article is gone, or when the session is. */
    const gone = async () => {
      if (!(await sb.auth.getSession()).data.session) return await fail("", { status: 401 });
      store.set({ busy: null, row: null, base: EMPTY, seen: false, told: null, failed: { says: "The article was deleted somewhere else. Your text is still here, and saving again makes a new article of it.", signedOut: false } });
      return false;
    };

    /** An address that can't be used. Goes to the field. */
    const refuse = (slug: string) => {
      store.set({ busy: null, problems: { ...store.get().problems, slug } });
      onProblem("slug");
      return false;
    };

    /** Starts the email to readers who asked for every new article. The server sends it once, however often it is asked. */
    const tellReaders = async (id: string, readers?: number) => {
      if (await post("/api/admin/notify", { id })) {
        if (readers !== undefined) store.set({ told: store.get().told ?? readers });
      } else toast("It is published, but the email to readers could not be started.", "bad", { label: "Send it now", run: () => { void tellReaders(id, readers); } });
    };

    /** Marks an article that readers have had as announced, so that no email calls it new when it comes back. */
    const passTurn = async (id: string) => {
      if (!(await post("/api/admin/notify", { pass: [id] }))) toast("When this article comes back, readers may get an email about it as if it were new.", "bad", { label: "Prevent that", run: () => { void passTurn(id); } });
    };

    const save = async (mode: Mode, { at, quiet, readers }: SaveOptions = {}): Promise<boolean> => {
      const { row: loaded, slot, busy, base, me, sent } = store.get();
      let { form } = store.get();
      if (busy) return false;
      const stop = () => { store.set({ busy: null }); return false; };
      if (!form.title.trim()) {
        store.set({ problems: { ...store.get().problems, title: "Give it a title first. It can still change." } });
        onProblem("title");
        return false;
      }
      if (!slugOf(form)) return refuse("The title gives no address. Type one with letters from a to z.");
      if (mode === "save" && loaded && isSame(form, base)) {
        if (!quiet) {
          toast("Nothing has changed since the last save.", "info");
          void post("/api/admin/embed", { id: loaded.id }); // Site health sends an article here that lacks it
        }
        return true;
      }
      store.set({ busy: mode, failed: null });
      try {
        // The hourly job, the phone or another tab may have moved it since it was loaded. A new
        // article can be there too, when the answer to its first save got lost: then this goes on with it.
        const { data: row, error: unread } = await read(loaded?.id ?? me);
        if (unread) return await fail("It could not be saved.", unread);
        if (loaded && !row) return await gone();
        const wentLive = !!loaded && !loaded.published && !!row?.published;
        if (loaded && row && !unmoved(loaded, row)) {
          const other = formFrom(row);
          // What a save from here has sent is not another's, even when its answer got lost.
          const ground = sent && isSame({ ...sent.form, date: "" }, other) ? other : base;
          const both = contested(ground, form, other);
          const verdict = both.length ? await settle(row, both) : "mine";
          if (!verdict) return stop();
          const now = store.get(), had = now.seen || wasSeen(row);
          if (verdict === "theirs") {
            // Theirs comes into the editor, and what was typed here waits as an unsaved text.
            store.set({ busy: null, row, base: other, form: other, seen: had, follow: followsTitle(had, other), savedAt: null, offers: [...typed(now), ...now.offers], kept: false });
            return false;
          }
          // Only what was changed here goes over it. An address that readers have by now stays, unless it was typed by hand.
          const over = (mine: Form): Form => ({ ...merged(ground, mine, other), ...(row.published && now.follow && { slug: row.slug }) });
          form = over(form);
          keepFocus(() => store.set({ row, base: other, form: over(now.form), seen: had, follow: now.follow && !had }));
        }
        if (wentLive && (mode === "draft" || mode === "schedule") && !(await ask({
          title: "It has gone live in the meantime", yes: mode === "draft" ? "Take offline" : "Take offline until then", no: "Leave it live", danger: true,
          body: "Readers can open it now. If you go on, they get “not found”.",
        }))) return stop();

        const slug = slugOf(form);
        if (loaded && row?.published && slug !== row.slug && mode !== "draft" && !(await ask({
          title: "Change the address of a live article?", yes: "Change it and update", no: "Go back", danger: true,
          body: `Links to /p/${row.slug} stop working. Whoever follows one, from a search, from LinkedIn or from an email, gets “not found”. There is no redirect.`,
        }))) return stop();
        if (slug !== row?.slug && await slugTakenServer(sb, slug, row?.id ?? me)) return refuse("Another article already uses this address.");

        // The version before this one, so that every save can be taken back.
        const kept: Failure | null = row && (await sb.rpc("save_article_version", { p_article_id: row.id })).error;

        const { seen } = store.get(), had = seen || wasSeen(row);
        const write = rowFor(mode, form, row, Date.now(), at, had);
        const first = (mode === "publish" && !had) || !!sent?.first;
        store.set({ sent: { form, first } });
        keepOwn(slot, store.get()); // the page may be gone before the answer is here
        const { data: saved, error } = row
          ? await sb.from("longform_articles").update(write).eq("id", row.id).select(EDITOR_COLUMNS).maybeSingle<Row>()
          : await sb.from("longform_articles").insert({ ...write, id: me }).select(EDITOR_COLUMNS).maybeSingle<Row>();
        if (error) {
          if (error.code) store.set({ sent: null }); // an answer, and nothing was saved
          return error.code === "23505" ? refuse(failureSays(error)) : await fail("It could not be saved.", error);
        }
        if (!saved) return await gone();

        // Typing may have gone on in the meantime, so the form itself stays as it is.
        const now = store.get();
        const next = { ...now.form, date: now.form.date === form.date ? "" : now.form.date, ...(now.form.slug === form.slug && { slug: saved.slug }) };
        const own = { ...formFrom(saved), content: form.content };
        const verb = verbFor(mode, row), known = had || wasSeen(saved);
        const after: Partial<State> = { row: saved, base: own, form: next, slot: saved.id, savedAt: Date.now(), busy: null, failed: null, problems: {}, sent: null, kept: !isSame(next, own), seen: known, follow: followsTitle(known, next) && now.follow };
        // Older texts that wait under "new" belong to another article and stay there.
        if (!loaded) {
          keepOwn(slot, { ...now, form: now.base, sent: null });
          Object.assign(after, { offers: [], shown: [] });
        }
        store.set(after);
        keepOwn(saved.id, store.get());
        if (!loaded) window.history.replaceState(null, "", `/admin/write/${saved.id}`);

        if (kept) toast(`Saved, but the version before this one could not be kept. ${failureSays(kept)}`, "warn");
        else if (!quiet) {
          const see = { label: "Open on the site", run: () => { window.open(`/p/${saved.slug}`, "_blank", "noopener"); } };
          if (mode === "publish") toast("Published. Readers can open it now.", "ok", see);
          else if (mode === "schedule") toast(`Scheduled. It goes live ${momentLabel(at, Intl.DateTimeFormat().resolvedOptions().timeZone)}.`);
          else if (verb === "unpublish") toast("Taken offline. It is a draft now.");
          else if (mode === "draft") toast("Back to a draft. It will not go live by itself.");
          else if (saved.published) toast("Updated. Readers see it like this now.", "ok", see);
          else toast(saved.scheduled_at ? "Changes saved. It stays scheduled." : "Draft saved.");
        }

        // None of this holds the writer up. The site's pages renew themselves within an hour in any case.
        void refreshSite({ slug: saved.slug, tags: tagsToRefresh(row?.tags, saved.tags ?? []) })
          .then(() => (row && row.slug !== saved.slug ? refreshSite({ slug: row.slug }) : undefined));
        void post("/api/admin/embed", { id: saved.id }); // related articles; the server tries again on the next save
        void logActivity(sb, verb, "article", saved.id, saved.title);
        if (first && saved.published) void tellReaders(saved.id, readers);
        // The job also announces a scheduled article when its time comes, unless its turn has passed.
        if (had && !saved.published) void passTurn(saved.id);
        return true;
      } catch (e) {
        return fail("It could not be saved.", e as Failure);
      }
    };

    /** Deletes the article with all that hangs on it. */
    const remove = async (): Promise<boolean> => {
      const { row, slot, busy } = store.get();
      if (!row || busy) return false;
      store.set({ busy: "delete", failed: null });
      try {
        const { data, error } = await sb.from("longform_articles").delete().eq("id", row.id).select("id");
        if (error) return await fail("It could not be deleted.", error);
        if (!data?.length && !(await sb.auth.getSession()).data.session) return await fail("", { status: 401 });
        keep(slot, null);
        store.set({ busy: null, form: store.get().base, offers: [] });
        await Promise.all([refreshSite({ slug: row.slug, tags: row.tags ?? [] }), logActivity(sb, "delete", "article", row.id, row.title)]);
        return true;
      } catch (e) {
        return fail("It could not be deleted.", e as Failure);
      }
    };

    /**
     * Takes in what happened to the article elsewhere: a page that the history brings back is as
     * old as its last visit, and one left open knows nothing of the hourly job or the phone.
     */
    const look = async () => {
      const was = store.get(), { row: before, slot } = was, id = before?.id ?? unanswered(was)?.by;
      if (was.busy || !id) return;
      const { data: now, error } = await read(id);
      const s = store.get(), lost = unanswered(s);
      if (error || s.busy || s.row !== before || (!before && lost?.by !== id)) return;
      if (!before) {
        // A new article that is there after all.
        if (!now) return;
        if (id !== s.me) {
          if (isDirty(s)) return; // another text was begun here since
          keep(id, writeDrafts([lost!, ...stored(id)]));
          keep(slot, writeDrafts(stored(slot).filter((d) => d.by !== id)));
          location.replace(`/admin/write/${id}`);
          return;
        }
        keepOwn(slot, { ...s, form: s.base, sent: null });
        store.set({ slot: id, offers: [], shown: [] });
        window.history.replaceState(null, "", `/admin/write/${id}`);
      } else if (!now) {
        if (isDirty(s)) await gone();
        else if ((await sb.auth.getSession()).data.session) location.reload(); // to the page that says so
        return;
      }
      const base = formFrom(now), seen = s.seen || wasSeen(now) || !!lost?.seen, own = !!s.sent && isSame({ ...s.sent.form, date: "" }, base);
      if (lost && lost.by !== s.me) {
        keep(slot, writeDrafts(stored(slot).map(({ sent, ...d }) => (d.by === lost.by ? d : { ...d, ...(sent && { sent }) }))));
        if (lost.sent === "first" && now.published) {
          toast("It was published after all. Readers can open it now.");
          void tellReaders(now.id);
        }
      }
      if (before && unmoved(before, now) && seen === s.seen) return;
      if (seen && !now.published) void passTurn(now.id);
      // The answer to a save from here got lost, so this is no change from elsewhere.
      if (s.sent && (own || !before)) {
        const form = { ...laid(base, held(s)), ...(s.form.date === s.sent.form.date && { date: "" }), ...(now.published && s.follow && { slug: now.slug }) };
        keepFocus(() => store.set({ row: now, base, form, seen, follow: s.follow && !seen, savedAt: null, failed: null, sent: null }));
      } else if (!isDirty(s) || isSame(s.form, base)) keepFocus(() => store.set({ row: now, base, form: base, seen, follow: followsTitle(seen, base), savedAt: null, failed: null, offers: s.offers.filter((d) => !isSame(laid(base, d), base)) }));
      // Where something is typed, only its state is taken over. The next save sees to the words.
      else store.set({ row: { ...(before ?? now), published: now.published, scheduled_at: now.scheduled_at }, seen, follow: s.follow && !seen, ...(now.published && s.follow && { form: { ...s.form, slug: s.base.slug } }) });
      // The answer to the first publication got lost, but it went through.
      if (s.sent?.first && now.published) {
        store.set({ sent: null, failed: null });
        toast("It was published after all. Readers can open it now.");
        void tellReaders(now.id);
      }
    };

    return { save, remove, look };
  }, [store, toast, ask, onProblem, settle]);
}
