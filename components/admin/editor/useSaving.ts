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
  EDITOR_COLUMNS, EMPTY, changedElsewhere, draftKey, failureSays, followsTitle, formFrom, isSame, isSignedOut, rowFor, slugOf, tagsToRefresh, verbFor, wasSeen, writeDrafts,
  type Failure, type Mode, type Row,
} from "@/lib/admin/article-save";
import type { useConsole } from "@/components/admin/Console";
import type { Store } from "./store";

type Tools = ReturnType<typeof useConsole>;

/** What to do when another tab or device saved the article in the meantime. */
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

/** A call that nothing waits for. False when the server did not take it. */
const post = (path: string, id: string) =>
  fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) }).then((r) => r.ok, () => false);

/** `onProblem` and `settle` have to stay the same functions. */
export function useSaving(store: Store, { toast, ask }: Tools, onProblem: (field: "title" | "slug") => void, settle: (theirs: Row) => Promise<Verdict>) {
  return useMemo(() => {
    const sb: SupabaseClient = getBrowserClient();

    /** Says why something failed and keeps everything. An ended session gets its own words. */
    const fail = async (what: string, e: Failure) => {
      const out = isSignedOut(e) || (!/fetch|network/i.test(e.message ?? "") && !(await sb.auth.getSession().catch(() => null))?.data.session);
      const says = out ? "You were signed out. Your text is kept in this browser." : `${what} ${failureSays(e)}`;
      store.set({ busy: null, failed: { says, signedOut: out } });
      return false;
    };

    /** Starts the email to readers who asked for every new article. The server sends it once, however often it is asked. */
    const tellReaders = async (id: string, readers?: number) => {
      if (await post("/api/admin/notify", id)) {
        if (readers !== undefined) store.set({ told: store.get().told ?? readers });
      } else toast("It is published, but the email to readers could not be started.", "bad", { label: "Send it now", run: () => { void tellReaders(id, readers); } });
    };

    const save = async (mode: Mode, { at, quiet, readers }: SaveOptions = {}): Promise<boolean> => {
      const { form, row, slot, busy, base, seen } = store.get();
      if (busy) return false;
      if (!form.title.trim()) {
        store.set({ problems: { ...store.get().problems, title: "Give it a title first. It can still change." } });
        onProblem("title");
        return false;
      }
      const slug = slugOf(form);
      if (!slug) {
        store.set({ problems: { ...store.get().problems, slug: "The title gives no address. Type one with letters from a to z." } });
        onProblem("slug");
        return false;
      }
      if (mode === "save" && row && isSame(form, base)) {
        if (!quiet) toast("Nothing has changed since the last save.", "info");
        return true;
      }
      if (row?.published && slug !== row.slug && mode !== "draft" && !(await ask({
        title: "Change the address of a live article?", yes: "Change it and update", no: "Go back", danger: true,
        body: `Links to /p/${row.slug} stop working. Whoever follows one, from a search, from LinkedIn or from an email, gets “not found”. There is no redirect.`,
      }))) return false;

      store.set({ busy: mode, failed: null });
      try {
        if (slug !== row?.slug && await slugTakenServer(sb, slug, row?.id ?? "")) {
          store.set({ busy: null, problems: { ...store.get().problems, slug: "Another article already uses this address." } });
          onProblem("slug");
          return false;
        }

        let kept: Failure | null = null;
        if (row) {
          const { data: theirs, error } = await sb.from("longform_articles").select(EDITOR_COLUMNS).eq("id", row.id).maybeSingle<Row>();
          if (error) return await fail("It could not be saved.", error);
          if (theirs && changedElsewhere({ base, updated_at: row.updated_at }, theirs) && !isSame(form, formFrom(theirs))) {
            const verdict = await settle(theirs);
            if (verdict !== "mine") {
              store.set({ busy: null });
              // Theirs comes into the editor, and what was typed here waits as an unsaved text.
              if (verdict) {
                const now = store.get(), next = formFrom(theirs), had = now.seen || wasSeen(theirs);
                store.set({ row: theirs, base: next, form: next, seen: had, follow: followsTitle(had, next), savedAt: Date.parse(theirs.updated_at), offers: [{ form: now.form, at: Date.now() }, ...now.offers], kept: false });
              }
              return false;
            }
          }
          // The version before this one, so that every save can be taken back.
          if (theirs) kept = (await sb.rpc("save_article_version", { p_article_id: row.id })).error;
        }

        const write = rowFor(mode, form, row, Date.now(), at, seen);
        const { data: saved, error } = row
          ? await sb.from("longform_articles").update(write).eq("id", row.id).select(EDITOR_COLUMNS).maybeSingle<Row>()
          : await sb.from("longform_articles").insert(write).select(EDITOR_COLUMNS).maybeSingle<Row>();
        if (error) {
          if (error.code === "23505") {
            store.set({ busy: null, problems: { ...store.get().problems, slug: failureSays(error) } });
            onProblem("slug");
            return false;
          }
          return await fail("It could not be saved.", error);
        }
        // The database answers with nothing when the article is gone, or when the session is.
        if (!saved) {
          if (!(await sb.auth.getSession()).data.session) return await fail("", { status: 401 });
          store.set({ busy: null, row: null, base: EMPTY, seen: false, told: null, failed: { says: "The article was deleted somewhere else. Your text is still here, and saving again makes a new article of it.", signedOut: false } });
          return false;
        }

        // Typing may have gone on in the meantime, so the form itself stays as it is.
        const now = store.get();
        const next = { ...now.form, date: now.form.date === form.date ? "" : now.form.date, ...(now.form.slug === form.slug && { slug: saved.slug }) };
        const own = { ...formFrom(saved), content: form.content };
        const more = !isSame(next, own);
        const verb = verbFor(mode, row), had = seen || wasSeen(saved);
        // Older texts that wait under "new" belong to another article and stay there.
        if (!row) keep(slot, writeDrafts(now.offers));
        const offers = row ? now.offers : [];
        keep(saved.id, writeDrafts([...(more ? [{ form: next, at: Date.now() }] : []), ...offers]));
        store.set({ row: saved, base: own, form: next, slot: saved.id, savedAt: Date.now(), busy: null, failed: null, problems: {}, offers, kept: more, seen: had, follow: followsTitle(had, next) && now.follow });
        if (!row) window.history.replaceState(null, "", `/admin/write/${saved.id}`);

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
        void post("/api/admin/embed", saved.id); // related articles; the server tries again on the next save
        void logActivity(sb, verb, "article", saved.id, saved.title);
        if (mode === "publish") void tellReaders(saved.id, readers);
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

    return { save, remove };
  }, [store, toast, ask, onProblem, settle]);
}
