"use client";
// What can be done to articles from their list. One article or thirty take the same path.
import { useState, type Dispatch, type SetStateAction } from "react";
import { useConsole } from "@/components/admin/Console";
import { getBrowserClient } from "@/lib/supabase/browser";
import { logActivity } from "@/lib/activity";
import { neverLive } from "@/lib/admin/articles";
import { refreshSite } from "@/lib/admin/refresh";
import { count, dateLabel } from "@/lib/admin/time";
import { chunks, fits, nameOf, sameValues, type ArticleRow, type ListState } from "@/lib/admin/article-list";

type Values = Partial<Pick<ArticleRow, "published" | "scheduled_at" | "created_at" | "category">>;
interface Group { ids: string[]; values: Values }
export type Ids = ReadonlySet<string>;

const TABLE = "longform_articles";
/** Where the editor keeps what was typed and not saved. */
const draftKey = (id: string) => `_lb_article_draft_${id}`;
const reason = (message: string) => (/fetch|network/i.test(message) ? "the database can’t be reached. Check your connection." : message);
const GONE = "the database did not take the change. Sign in again and try once more.";

/** Writes each group and says which rows really changed: a row that is refused is no error to the database. */
async function save(groups: Group[]): Promise<{ done: Ids; error: string | null }> {
  const sb = getBrowserClient();
  const results = await Promise.all(groups.flatMap((g) => chunks(g.ids).map((ids) => sb.from(TABLE).update(g.values).in("id", ids).select("id"))));
  const failed = results.find((r) => r.error)?.error;
  return { done: new Set(results.flatMap((r) => (r.data ?? []).map((a: { id: string }) => a.id))), error: failed ? reason(failed.message) : null };
}

export function useWork({ state, refresh, setLeaving, onDone }: {
  state: ListState;
  refresh: () => void;
  /** Rows on their way out of this list, because of what was just done to them. */
  setLeaving: Dispatch<SetStateAction<Ids>>;
  onDone: () => void;
}) {
  const { toast, ask } = useConsole();
  const [busy, setBusy] = useState<Ids>(new Set());

  const mark = (set: Dispatch<SetStateAction<Ids>>, ids: string[], on: boolean) => set((had) => {
    const next = new Set(had);
    for (const id of ids) if (on) next.add(id); else next.delete(id);
    return next;
  });
  const log = (verb: string, rows: ArticleRow[], sentence: string) => (rows.length === 1
    ? logActivity(getBrowserClient(), verb, "article", rows[0].id, rows[0].title)
    : logActivity(getBrowserClient(), "bulk", "article", null, sentence));
  /** The site's pages that show these articles. One article's topics are known; for several, every topic page is made again. */
  const publicPages = (rows: ArticleRow[], topics: boolean) =>
    void refreshSite({ slugs: rows.map((r) => r.slug), ...(topics && (rows.length === 1 ? { tags: rows[0].tags } : { allTags: true })) });

  const change = async (rows: ArticleRow[], groups: Group[], { verb, could, says, topics }: {
    verb: string;
    /** After "Could not", such as "publish". */
    could: (what: string) => string;
    says: (what: string) => string;
    /** Whether it changes what topic pages list. */
    topics: boolean;
  }): Promise<boolean> => {
    const after = new Map(groups.flatMap((g) => g.ids.map((id) => [id, g.values] as const)));
    const ids = rows.map((r) => r.id);
    const out = rows.filter((r) => !fits(state, { ...r, ...after.get(r.id) })).map((r) => r.id);
    mark(setBusy, ids, true);
    mark(setLeaving, out, true);
    const { done, error } = await save(groups.filter((g) => g.ids.length));
    mark(setBusy, ids, false);
    const changed = rows.filter((r) => done.has(r.id)), left = rows.filter((r) => !done.has(r.id));
    if (left.length) {
      mark(setLeaving, left.map((r) => r.id), false);
      toast(`Could not ${could(nameOf(left))}: ${error ?? GONE}`, "bad");
    }
    if (changed.length) {
      const columns = [...new Set(groups.flatMap((g) => Object.keys(g.values)))] as (keyof Values)[];
      const sentence = says(nameOf(changed));
      toast(sentence, "ok", { label: "Undo", run: () => void undo(changed, columns, topics) });
      void log(verb, changed, sentence);
      publicPages(changed, topics);
      onDone();
    }
    refresh();
    return changed.length > 0;
  };

  const undo = async (was: ArticleRow[], columns: (keyof Values)[], topics: boolean) => {
    const { done, error } = await save(sameValues(was, columns));
    const back = was.filter((r) => done.has(r.id)), left = was.filter((r) => !done.has(r.id));
    if (left.length) toast(`Could not put ${nameOf(left)} back: ${error ?? GONE}`, "bad");
    if (back.length) {
      const sentence = `Put ${nameOf(back)} back as ${back.length === 1 ? "it was" : "they were"}.`;
      mark(setLeaving, back.map((r) => r.id), false);
      toast(sentence);
      void logActivity(getBrowserClient(), "bulk", "article", back.length === 1 ? back[0].id : null, sentence);
      publicPages(back, topics);
    }
    refresh();
  };

  const publish = async (chosen: ArticleRow[]) => {
    const rows = chosen.filter((r) => !r.published), live = chosen.length - rows.length;
    if (!rows.length) return toast(live === 1 ? "It is live already." : `All ${live} are live already.`, "info");
    const one = rows.length === 1, blank = rows.filter((r) => r.missing.includes("text"));
    const fresh = rows.filter(neverLive), before = rows.filter((r) => !neverLive(r));
    const sure = await ask({
      title: `Publish ${nameOf(rows)}?`,
      body: [
        live > 0 && `The other ${live === 1 ? "one is" : `${live} are`} live already.`,
        blank.length > 0 && (one ? "It has no text yet, so readers would open an empty page." : `${nameOf(blank)} ${blank.length === 1 ? "has" : "have"} no text yet, so readers would open an empty page.`),
        one && before.length > 0 && `It was live before and keeps its date, ${dateLabel(rows[0].created_at)}.`,
        `Readers see ${one ? "it" : "them"} at once. Those who asked for an email with every new article don’t get one: that is only sent when you publish from the editor.`,
      ].filter(Boolean).join(" "),
      yes: one ? "Publish" : `Publish ${rows.length} articles`,
    });
    if (!sure) return;
    await change(rows, [
      { ids: fresh.map((r) => r.id), values: { published: true, scheduled_at: null, created_at: new Date().toISOString() } },
      { ids: before.map((r) => r.id), values: { published: true, scheduled_at: null } },
    ], { verb: "publish", could: (what) => `publish ${what}`, says: (what) => `Published ${what}.`, topics: true });
  };

  // The time it was scheduled for goes too, or the hourly job would publish it again.
  const takeOffline = async (chosen: ArticleRow[]) => {
    const rows = chosen.filter((r) => r.published || r.scheduled_at);
    if (!rows.length) return toast(chosen.length === 1 ? "It is a draft, so nobody can see it." : "These are drafts, so nobody can see them.", "info");
    const waiting = rows.every((r) => !r.published);
    await change(rows, [{ ids: rows.map((r) => r.id), values: { published: false, scheduled_at: null } }], {
      verb: waiting ? "draft" : "unpublish", topics: true,
      could: (what) => (waiting ? `cancel the schedule of ${what}` : `take ${what} offline`),
      says: (what) => (waiting ? `Cancelled the schedule of ${what}.` : `Took ${what} offline.`),
    });
  };

  const setCategory = async (chosen: ArticleRow[], category: string | null) => {
    const rows = chosen.filter((r) => r.category !== category);
    if (!rows.length) return toast(category ? `${chosen.length === 1 ? "It is" : "They are"} in ${category} already.` : "None of them has a category.", "info");
    await change(rows, [{ ids: rows.map((r) => r.id), values: { category } }], {
      verb: "update", topics: false,
      could: (what) => `change the category of ${what}`,
      says: (what) => (category ? `Put ${what} in ${category}.` : `Took ${what} out of ${rows.length === 1 ? "its category" : "their categories"}.`),
    });
  };

  /** Every article without a category, on this page or not. */
  const setAllCategories = async (n: number, category: string) => {
    if (!(await ask({ title: `Put all ${n} articles in ${category}?`, body: "This is for every article that has no category yet, drafts included.", yes: `Put ${n} in ${category}` }))) return;
    const sb = getBrowserClient();
    // Who they are has to be known before, for the way back and for their pages.
    const { data, error: unread } = await sb.from(TABLE).select("id,slug").is("category", null).limit(1000);
    if (unread) return toast(`Could not put them in ${category}: ${reason(unread.message)}`, "bad");
    const { data: changed, error } = await sb.rpc("bulk_set_category", { p_from: null, p_to: category });
    if (error) return toast(`Could not put them in ${category}: ${reason(error.message)}`, "bad");
    const were = (data ?? []) as { id: string; slug: string }[];
    const sentence = `Put ${count(Number(changed), "article")} in ${category}.`;
    void logActivity(sb, "bulk", "article", null, sentence);
    void refreshSite({ slugs: were.map((a) => a.slug) });
    onDone();
    refresh();
    const back = async () => {
      const { done, error: stuck } = await save([{ ids: were.map((a) => a.id), values: { category: null } }]);
      if (done.size < were.length) toast(`Could not put ${count(were.length - done.size, "article")} back: ${stuck ?? GONE}`, "bad");
      if (done.size) {
        const says = `Put ${count(done.size, "article")} back as they were.`;
        toast(says);
        void logActivity(sb, "bulk", "article", null, says);
        void refreshSite({ slugs: were.map((a) => a.slug) });
      }
      refresh();
    };
    toast(sentence, "ok", were.length === Number(changed) ? { label: "Undo", run: () => void back() } : undefined);
  };

  const remove = async (rows: ArticleRow[]) => {
    const one = rows.length === 1, live = rows.filter((r) => r.published).length;
    const sure = await ask({
      title: `Delete ${nameOf(rows)}?`, danger: true,
      body: `${one ? "Its" : "Their"} comments, earlier versions and visit counts go too. This can’t be undone.${live ? ` ${one ? "It is" : live === rows.length ? "They are" : `${live} of them ${live === 1 ? "is" : "are"}`} live: to hide ${one || live === 1 ? "it" : "them"} from readers and keep the text, take ${one || live === 1 ? "it" : "them"} offline instead.` : ""}`,
      yes: one ? "Delete the article" : `Delete ${rows.length} articles`,
      // Many at once is seldom what was meant.
      ...(rows.length >= 10 && { type: `delete ${rows.length}` }),
    });
    if (!sure) return;
    const ids = rows.map((r) => r.id);
    mark(setBusy, ids, true);
    const { data, error } = await getBrowserClient().from(TABLE).delete().in("id", ids).select("id");
    mark(setBusy, ids, false);
    const done = new Set((data ?? []).map((a: { id: string }) => a.id));
    const gone = rows.filter((r) => done.has(r.id)), left = rows.filter((r) => !done.has(r.id));
    if (left.length) toast(`Could not delete ${nameOf(left)}: ${error ? reason(error.message) : GONE}`, "bad");
    if (gone.length) {
      const sentence = `Deleted ${nameOf(gone)}.`;
      mark(setLeaving, gone.map((r) => r.id), true);
      try {
        for (const r of gone) localStorage.removeItem(draftKey(r.id));
      } catch {
        // Storage is closed to this page, so there was nothing in it.
      }
      toast(sentence);
      void log("delete", gone, sentence);
      publicPages(gone, true);
      onDone();
    }
    refresh();
  };

  const copyLink = async (row: ArticleRow) => {
    const link = `${location.origin}/p/${row.slug}`;
    try {
      await navigator.clipboard.writeText(link);
      toast(row.published ? "Copied the link." : "Copied the link. It opens once the article is live.");
    } catch {
      toast(`The browser did not allow copying. The link is ${link}`, "warn");
    }
  };

  return { busy, publish, takeOffline, setCategory, setAllCategories, remove, copyLink };
}
export type Work = ReturnType<typeof useWork>;
