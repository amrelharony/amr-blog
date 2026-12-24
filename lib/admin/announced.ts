// What became of the email that announces a new article to instant readers. Server only:
// just the service key may read the log.
import type { SupabaseClient } from "@supabase/supabase-js";

export interface Announced {
  /** How many readers got it; null when none ever went out or it can't be told. */
  told: number | null;
  /** How many still get it, when the sending stopped on the way. */
  waiting: number;
  /** The sending has begun and not ended, so it is not known who has it. */
  midway: boolean;
}

interface Log { status: string; recipient_count: number; batch_remaining: number }

export function announced(log: Log | null): Announced {
  if (!log) return { told: null, waiting: 0, midway: false };
  const open = log.status !== "sent";
  return { told: Math.max(0, log.recipient_count - log.batch_remaining), waiting: open ? log.batch_remaining : 0, midway: log.status === "in_progress" };
}

/** Null when it can't be read. */
export async function readAnnounced(service: SupabaseClient | null, article: string): Promise<Announced | null> {
  if (!service) return null;
  const { data, error } = await service.from("article_notification_log").select("status,recipient_count,batch_remaining").eq("article_id", article).maybeSingle<Log>();
  return error ? null : announced(data);
}
