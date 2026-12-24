import Console, { type Badges } from "@/components/admin/Console";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import { health } from "@/lib/admin/health-read";
import { troubles } from "@/lib/admin/health";

export const dynamic = "force-dynamic";

async function badges(): Promise<Badges> {
  const sb = await createClient();
  const [comments, checks] = await Promise.all([
    sb.from("article_comments").select("id", { count: "exact", head: true }).eq("status", "pending").then((r) => r.count ?? 0, () => 0),
    health(sb).catch(() => []),
  ]);
  return { comments, health: troubles(checks).length };
}

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin(); // each page asks again, since a layout stays while its pages change
  return <Console badges={badges()}>{children}</Console>;
}
