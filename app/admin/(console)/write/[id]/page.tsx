import type { Metadata } from "next";
import "../editor.css";
import Desk from "@/components/admin/editor/Desk";
import NotHere, { CouldNotLoad } from "@/components/admin/editor/NotHere";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import { formFrom } from "@/lib/admin/article-save";
import { readArticle, readPast, readSetup } from "../data";

export const metadata: Metadata = { title: "Edit" };
export const dynamic = "force-dynamic";

export default async function ArticlePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const sb = await createClient();
  const [setup, row] = await Promise.all([readSetup(sb), readArticle(sb, id)]);
  if (row && "error" in row) return <CouldNotLoad why={row.error} />;
  if (!row) return <NotHere id={id} />;
  return <Desk key={row.id} setup={setup} start={{ row, form: formFrom(row), slot: row.id, ...(await readPast(sb, row)) }} />;
}
