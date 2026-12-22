// What there is to say in an article, for scripts/record.py.
import { renderArticleHtml } from "@/lib/markdown/parse";
import { getArticleBySlug } from "@/lib/queries/articles";
import { script } from "@/lib/reader/script";
import { decodeRouteParam } from "@/lib/route-param";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const article = await getArticleBySlug(decodeRouteParam((await params).slug));
  if (!article) return new Response("No such article", { status: 404 });
  return Response.json(script(renderArticleHtml(article.content)), {
    headers: { "Cache-Control": "public, s-maxage=3600" },
  });
}
