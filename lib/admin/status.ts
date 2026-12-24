// Where a post stands. The database keeps two columns, `published` and
// `scheduled_at`, and the two kinds of post read them differently:
//   - an article waits unpublished until the scheduled sweep publishes it;
//   - a thought is published at once and stays hidden until its time comes
//     (row-level security shows it only from then on), so no sweep is needed.
import type { IconName } from "@/components/admin/Icon";
import type { Tone } from "@/components/admin/kit";

export interface Timed { published: boolean | null; scheduled_at: string | null }

export type ArticleState = "live" | "scheduled" | "overdue" | "draft";
export type ThoughtState = "live" | "scheduled" | "stuck" | "draft";

export const ARTICLE_STATE: Record<ArticleState, { label: string; tone: Tone; icon: IconName }> = {
  live: { label: "Live", tone: "ok", icon: "live" },
  scheduled: { label: "Scheduled", tone: "info", icon: "clock" },
  overdue: { label: "Late", tone: "bad", icon: "bad" },
  draft: { label: "Draft", tone: "off", icon: "draft" },
};

export const THOUGHT_STATE: Record<ThoughtState, { label: string; tone: Tone; icon: IconName }> = {
  live: ARTICLE_STATE.live,
  scheduled: ARTICLE_STATE.scheduled,
  stuck: { label: "Never went out", tone: "bad", icon: "bad" },
  draft: ARTICLE_STATE.draft,
};

/** The sweep is meant to run every hour, so a post is late only after two. */
export const LATE_AFTER_MS = 2 * 3_600_000;

export function articleState(row: Timed, now = Date.now()): ArticleState {
  if (row.published) return "live";
  if (!row.scheduled_at) return "draft";
  return Date.parse(row.scheduled_at) + LATE_AFTER_MS < now ? "overdue" : "scheduled";
}

export function thoughtState(row: Timed, now = Date.now()): ThoughtState {
  const at = row.scheduled_at ? Date.parse(row.scheduled_at) : 0;
  if (row.published) return at > now ? "scheduled" : "live";
  // Saved by the console before 2027, which left scheduled thoughts unpublished:
  // nothing ever publishes those, whatever their time.
  return row.scheduled_at ? "stuck" : "draft";
}
