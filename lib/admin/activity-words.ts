// The activity log in sentences. Rows hold a verb, a kind and a short note
// (lib/activity.ts); old and new rows use the same few verbs.
import type { IconName } from "@/components/admin/Icon";
import { count } from "./time";

export interface LogRow { action: string; entity_type: string | null; entity_id?: string | null; summary: string | null }

const VERBS: Record<string, { past: string; icon: IconName }> = {
  publish: { past: "Published", icon: "live" },
  update: { past: "Updated", icon: "write" },
  unpublish: { past: "Took offline", icon: "ban" },
  draft: { past: "Saved a draft of", icon: "draft" },
  schedule: { past: "Scheduled", icon: "clock" },
  delete: { past: "Deleted", icon: "trash" },
  approved: { past: "Approved", icon: "check" },
  pending: { past: "Put back in the queue", icon: "undo" },
  spam: { past: "Marked as spam", icon: "ban" },
  reply: { past: "Replied to", icon: "reply" },
  pin: { past: "Pinned", icon: "pin" },
  unpin: { past: "Unpinned", icon: "pin" },
  restore: { past: "Went back to an earlier version of", icon: "history" },
  unsubscribe: { past: "Unsubscribed", icon: "ban" },
  send: { past: "Sent", icon: "send" },
  test: { past: "Sent a test of", icon: "send" },
  block: { past: "Blocked", icon: "ban" },
  unblock: { past: "Unblocked", icon: "undo" },
};
const KINDS: Record<string, string> = { article: "article", thought: "thought", comment: "comment", subscriber: "subscriber", newsletter: "newsletter", domain: "email domain" };

export function describeActivity(row: LogRow): { says: string; icon: IconName } {
  const note = row.summary?.trim();
  const kind = KINDS[row.entity_type ?? ""] ?? row.entity_type ?? "item";
  // A bulk change already is a sentence: "Published 4."
  if (row.action === "bulk") return { says: note ? note.replace(/\.$/, "").replace(/^(\w+ )(\d+)$/, (_, v: string, n: string) => v + count(Number(n), kind)) : `Changed several ${kind}s`, icon: "articles" };
  const verb = VERBS[row.action];
  const many = note?.match(/^(\d+) (\w+)\(s\)$/);
  const what = many ? count(Number(many[1]), many[2]) : note ? (row.entity_type === "article" || row.entity_type === "thought" ? `“${note}”` : note) : `a ${kind}`;
  return verb ? { says: `${verb.past} ${what}`, icon: verb.icon } : { says: `${row.action.charAt(0).toUpperCase()}${row.action.slice(1)}: ${what}`, icon: "activity" };
}
