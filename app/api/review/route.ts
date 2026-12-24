// Review links (lib/admin/reviews.ts).
//   GET ?article=<id>  the author: an article's links, ready to copy, and what reviewers wrote.
//   PUT {article}      the author: makes a link.
//   DELETE {token}     the author: ends a link now.
//   POST {link}        whoever has a link that works: what was written through it. The
//                      database does not say when it turned a remark away, so the review
//                      page looks here before it tells a reviewer that theirs was kept.
//                      `link` is the last part of its address, signature included.
import { NextResponse, type NextRequest } from "next/server";
import { serviceOrNull } from "@/lib/admin/health-read";
import { reviewPath, readLink } from "@/lib/admin/review-link";
import { WORKS_MS, isToken, linksOf, openReview, type ReviewLink, type ReviewLinks } from "@/lib/admin/reviews";
import { isAdminUser } from "@/lib/auth/require-admin";
import { logEvent } from "@/lib/log";
import { clientIpFrom, createIpWindow } from "@/lib/rate-limit/ip-window";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const limiter = createIpWindow({ limit: 40, windowMs: 60_000 });
const answer = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const said = async (req: NextRequest, name: string) => ((await req.json().catch(() => null)) as Record<string, unknown> | null)?.[name];

export async function GET(req: NextRequest) {
  if (!(await isAdminUser())) return answer({ error: "You are signed out." }, 401);
  const article = req.nextUrl.searchParams.get("article");
  if (!isToken(article)) return answer({ error: "Which article?" }, 400);
  // Row-level security that keeps the author out shows as an empty list, not as an error,
  // so the service key reads where there is one.
  const service = serviceOrNull();
  try {
    const links = await linksOf(service ?? (await createClient()), article);
    return answer({ links: links.map((l) => ({ ...l, path: reviewPath(l.token, article) })), opens: !!service } satisfies ReviewLinks);
  } catch (e) {
    return answer({ error: `The database said: ${e instanceof Error ? e.message : e}`, opens: !!service }, 502);
  }
}

export async function PUT(req: NextRequest) {
  if (!(await isAdminUser())) return answer({ error: "You are signed out." }, 401);
  const article = await said(req, "article"), token = crypto.randomUUID();
  if (!isToken(article)) return answer({ error: "Which article?" }, 400);
  const path = reviewPath(token, article);
  if (!path) return answer({ error: "The site lacks its service key." }, 503);
  const { error } = await (await createClient()).rpc("create_review_link", { p_article_id: article, p_token: token });
  if (error) return answer({ error: `The database said: ${error.message}` }, 502);
  const now = Date.now();
  return answer({ token, path, made: new Date(now).toISOString(), ends: new Date(now + WORKS_MS).toISOString(), remarks: [] } satisfies ReviewLink, 201);
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdminUser())) return answer({ error: "You are signed out." }, 401);
  const token = await said(req, "token");
  if (!isToken(token)) return answer({ error: "Which link?" }, 400);
  const service = serviceOrNull();
  if (!service) return answer({ error: "The site lacks its service key." }, 503);
  const now = new Date().toISOString();
  const { error } = await service.from("article_reviews").update({ expires_at: now }).eq("review_token", token).gt("expires_at", now);
  return error ? answer({ error: error.message }, 502) : answer({ ended: now });
}

export async function POST(req: NextRequest) {
  const { allowed, retryAfterSec } = limiter.check(clientIpFrom(req.headers));
  if (!allowed) return NextResponse.json({ state: "busy" }, { status: 429, headers: { "Retry-After": String(retryAfterSec) } });
  const service = serviceOrNull();
  if (!service) return answer({ state: "failed" }, 503);
  const link = readLink(await said(req, "link"));
  if (!link) return answer({ state: "unknown" }, 404);
  const found = await openReview(service, link.token, link.fits);
  if (found.state === "open") return answer({ state: "open", remarks: found.remarks });
  if (found.state === "failed") logEvent("review.failed", { message: found.why });
  return answer({ state: found.state }, found.state === "failed" ? 503 : found.state === "ended" ? 410 : 404);
}
