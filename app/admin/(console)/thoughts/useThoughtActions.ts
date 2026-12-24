"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useConsole } from "@/components/admin/Console";
import { getBrowserClient } from "@/lib/supabase/browser";
import { logActivity } from "@/lib/activity";
import { refreshSite } from "@/lib/admin/refresh";
import { nameOf, type ThoughtRow } from "@/lib/admin/thought-form";

/** Why the database said no, in words that help. */
export const because = (error: { message: string } | null) =>
  !error ? "it is no longer there. Load the page again." : /fetch|network|load failed/i.test(error.message) ? "there was no connection. Try again in a moment." : error.message;

type Fields = Partial<Omit<ThoughtRow, "id" | "state">> & { linkedin_posted?: true };

/** Writes a thought, notes it in the activity log and has the site's pages made again. */
export function useThoughtActions() {
  const { toast } = useConsole();
  const router = useRouter();
  const sb = getBrowserClient();
  const [refreshing, start] = useTransition();
  const [busy, setBusy] = useState<{ id: string; verb: string } | null>(null);

  const after = async (verb: string, id: string | null, name: string) => {
    await Promise.all([logActivity(sb, verb, "thought", id, name), refreshSite()]);
    start(() => router.refresh());
  };

  /** Saves a new one. False when it failed, which has then been said. */
  const create = async (fields: Fields & { content: string }, verb: string, failed: string): Promise<boolean> => {
    setBusy({ id: "new", verb });
    const { data, error } = await sb.from("microblog").insert(fields).select("id").single();
    if (error) toast(`${failed}: ${because(error)}`, "bad");
    else await after(verb, data.id, nameOf({ content: fields.content, poll: fields.poll ?? null }));
    setBusy(null);
    return !error;
  };

  const change = async (t: ThoughtRow, fields: Fields, verb: string, failed: string): Promise<boolean> => {
    setBusy({ id: t.id, verb });
    const { data, error } = await sb.from("microblog").update(fields).eq("id", t.id).select("id");
    const ok = !error && !!data?.length;
    if (!ok) toast(`${failed}: ${because(error)}`, "bad");
    else await after(verb, t.id, nameOf({ ...t, ...fields }));
    setBusy(null);
    return ok;
  };

  /** "held" when it can't be deleted, which is left for the caller to say. */
  const remove = async (t: ThoughtRow): Promise<boolean | "held"> => {
    setBusy({ id: t.id, verb: "delete" });
    const { data, error } = await sb.from("microblog").delete().eq("id", t.id).select("id");
    // The live database keeps a thought for as long as readers' comments hang on it.
    const held = error?.code === "23503";
    const ok = !error && !!data?.length;
    if (!ok && !held) toast(`Could not delete it: ${because(error)}`, "bad");
    if (ok) await after("delete", t.id, nameOf(t));
    setBusy(null);
    return held ? "held" : ok;
  };

  return { sb, busy: busy?.id ?? (refreshing ? "page" : null), verb: busy?.verb, create, change, remove };
}
