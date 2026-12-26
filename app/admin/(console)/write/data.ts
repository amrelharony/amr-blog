// What both pages of the editor read before it opens. Server only.
import type { SupabaseClient } from "@supabase/supabase-js";
import { TAG_VOCABULARY } from "@/lib/ai/tags";
import { readSettings } from "@/lib/admin/health";
import { health, serviceOrNull } from "@/lib/admin/health-read";
import { EDITOR_COLUMNS, type Row } from "@/lib/admin/article-save";
import { readAnnounced } from "@/lib/admin/announced";
import { neverLive } from "@/lib/admin/articles";
import type { Series, Setup } from "@/components/admin/editor/store";

const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

/** The article, null when there is none, or an error in words. */
export async function readArticle(sb: SupabaseClient, id: string): Promise<Row | null | { error: string }> {
  if (!UUID.test(id)) return null;
  const { data, error } = await sb.from("longform_articles").select(EDITOR_COLUMNS).eq("id", id).maybeSingle<Row>();
  return error ? { error: error.message } : data;
}

/** Names of series and tags to choose from, and which keys are set. A list that can't be read is only empty. */
export async function readSetup(sb: SupabaseClient): Promise<Setup> {
  const [series, tagged] = await Promise.all([
    sb.from("longform_articles").select("series_name,series_order").not("series_name", "is", null).order("created_at", { ascending: false }).limit(1000),
    sb.from("longform_articles").select("tags").eq("published", true).order("created_at", { ascending: false }).limit(400),
  ]);
  const names = new Map<string, Series>();
  for (const { series_name, series_order } of (series.data ?? []) as { series_name: string; series_order: number | null }[]) {
    const one = names.get(series_name) ?? { name: series_name, parts: [] };
    if (series_order) one.parts.push(series_order);
    names.set(series_name, one);
  }
  const uses = new Map<string, number>(TAG_VOCABULARY.map((t) => [t, 1]));
  for (const { tags } of (tagged.data ?? []) as { tags: string[] | null }[]) for (const t of tags ?? []) uses.set(t, (uses.get(t) ?? 0) + 1);
  // Of two spellings, "Banking" and "banking", only the one used most is offered.
  const spelled = new Map<string, string>();
  for (const [t] of [...uses].sort((a, b) => b[1] - a[1])) if (!spelled.has(t.toLowerCase())) spelled.set(t.toLowerCase(), t);
  const { ai, email } = readSettings();
  // Share the health reading without making the editor wait for the reports.
  const reports = health(sb);
  const verdict = (id: "schedule" | "linkedin") => reports.then(
    (checks) => checks.find((c) => c.id === id)?.verdict ?? "unknown",
    () => "unknown" as const,
  );
  return {
    series: [...names.values()].map((s) => ({ ...s, parts: s.parts.sort((a, b) => a - b) })),
    tags: [...spelled.values()].slice(0, 500),
    ai, email,
    schedule: verdict("schedule"),
    linkedin: verdict("linkedin"),
  };
}

/** When the article was last saved, and how many readers got an email about it. */
export async function readPast(sb: SupabaseClient, row: Row): Promise<{ savedAt: string | null; told: number | null }> {
  // Visits move `updated_at` as well. A version is kept at each save, so the newest one tells when that was.
  const [versions, log] = await Promise.all([
    sb.rpc("list_article_versions", { p_article_id: row.id }).then((r) => (r.data ?? []) as { created_at: string }[], () => []),
    readAnnounced(serviceOrNull(), row.id).catch(() => null),
  ]);
  return { savedAt: neverLive(row) ? row.updated_at : versions[0]?.created_at ?? null, told: log && log.told };
}
