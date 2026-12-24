import type { Metadata } from "next";
import "./editor.css";
import Desk from "@/components/admin/editor/Desk";
import NotHere, { CouldNotLoad } from "@/components/admin/editor/NotHere";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import { EMPTY, copyFrom } from "@/lib/admin/article-save";
import { readArticle, readSetup } from "./data";

export const metadata: Metadata = { title: "Write" };
export const dynamic = "force-dynamic";

/** A new article, or with ?copy=<id> a new draft made from another one. */
export default async function NewArticlePage({ searchParams }: { searchParams: Promise<{ copy?: string | string[] }> }) {
  await requireAdmin();
  const { copy } = await searchParams;
  const sb = await createClient();
  if (!copy) return <Desk setup={await readSetup(sb)} start={{ row: null, form: EMPTY, slot: "", savedAt: null, told: null }} />;
  const [setup, from] = await Promise.all([readSetup(sb), readArticle(sb, String(copy))]);
  if (from && "error" in from) return <CouldNotLoad why={from.error} />;
  if (!from) return <NotHere id={String(copy)} />;
  return <Desk setup={setup} start={{ row: null, form: copyFrom(from), slot: `copy-${from.id}`, savedAt: null, told: null }} />;
}
