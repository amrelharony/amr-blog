import type { Metadata } from "next";
import "./articles.css";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import { parseList } from "@/lib/admin/article-list";
import { serviceOrNull } from "@/lib/admin/health-read";
import { readArticleList } from "@/lib/queries/admin-articles";
import Articles from "./Articles";

export const metadata: Metadata = { title: "Articles" };
export const dynamic = "force-dynamic";

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const state = parseList(await searchParams);
  const list = await readArticleList(await createClient(), state, serviceOrNull()).catch((e: unknown) => {
    console.error("[admin/articles]", e);
    return null;
  });
  return <Articles state={list ? { ...state, page: list.page } : state} list={list} />;
}
