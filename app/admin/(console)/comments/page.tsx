import type { Metadata } from "next";
import Link from "next/link";
import "./comments.css";
import Icon from "@/components/admin/Icon";
import Again from "@/components/admin/Again";
import { Card, Empty, Notice, PageHead, btn } from "@/components/admin/kit";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import { readSettings } from "@/lib/admin/health";
import { serviceOrNull } from "@/lib/admin/health-read";
import { PER_PAGE, address, commentSearch, firstShow, readId, readShow, type CommentCard, type CommentRow, type CommentStatus, type Node, type Show } from "@/lib/admin/comments";
import Inbox from "./Inbox";
import SearchComments from "./SearchComments";
import Tabs from "@/components/admin/Tabs";

export const metadata: Metadata = { title: "Comments" };
export const dynamic = "force-dynamic";

const TABS: { show: Show; label: string }[] = [{ show: "pending", label: "Waiting" }, { show: "approved", label: "Approved" }, { show: "spam", label: "Spam" }, { show: "all", label: "All" }];
const NONE: Record<Show, { title: string; says: string }> = {
  pending: { title: "Nothing waits for you", says: "Comments you hide from the site wait here until you decide." },
  approved: { title: "None are approved", says: "Readers see no comments at the moment." },
  spam: { title: "No spam", says: "What you mark as spam is kept here, out of readers’ sight." },
  all: { title: "No comments", says: "" },
};

export default async function CommentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const typed = typeof params.q === "string" ? params.q.slice(0, 200) : "";
  const article = readId(params.article), search = commentSearch(typed), asked = readShow(params.show);
  const sb = await createClient();

  const amount = (status: CommentStatus) => {
    let q = sb.from("article_comments").select("id", { count: "exact", head: true }).eq("status", status);
    if (article) q = q.eq("article_id", article);
    if (search) q = q.or(search);
    return q;
  };
  const [pending, approved, spam, about] = await Promise.all([
    amount("pending"), amount("approved"), amount("spam"),
    article ? sb.from("longform_articles").select("id,title,slug,published").eq("id", article).maybeSingle() : null,
  ]);
  const counts: Record<Show, number> = { pending: pending.count ?? 0, approved: approved.count ?? 0, spam: spam.count ?? 0, all: 0 };
  counts.all = counts.pending + counts.approved + counts.spam;
  const show = asked ?? firstShow(counts.pending);

  // An action can empty the last page; the one before it then takes its place.
  const pages = Math.max(1, Math.ceil(counts[show] / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(params.page)) || 1));
  let list = sb.from("article_comments").select("id,article_id,parent_id,author_name,author_id,content,created_at,likes,status");
  if (show !== "all") list = list.eq("status", show);
  if (article) list = list.eq("article_id", article);
  if (search) list = list.or(search);
  const read = await list.order("created_at", { ascending: false }).order("id", { ascending: false }).range((page - 1) * PER_PAGE, page * PER_PAGE - 1);
  const rows = (read.data ?? []) as CommentRow[];

  // What the cards say about the article, the thread and the reader.
  const articleIds = [...new Set(rows.map((r) => r.article_id))], parentIds = [...new Set(rows.flatMap((r) => r.parent_id ?? []))];
  const service = rows.length ? serviceOrNull() : null;
  const [articles, parents, threads, mail] = rows.length ? await Promise.all([
    sb.from("longform_articles").select("id,title,slug,published").in("id", articleIds),
    parentIds.length ? sb.from("article_comments").select("id,author_name,content").in("id", parentIds) : null,
    sb.from("article_comments").select("id,article_id,parent_id,status,author_id").in("article_id", articleIds).limit(1000),
    service ? service.from("comment_subscriptions").select("comment_id").in("comment_id", rows.map((r) => r.id)).is("unsubscribed_at", null) : null,
  ]) : [null, null, null, null];
  const cards: CommentCard[] = rows.map((r) => {
    const a = articles?.data?.find((x) => x.id === r.article_id), p = r.parent_id && parents?.data?.find((x) => x.id === r.parent_id);
    return {
      ...r,
      article: a ? { title: a.title || "Untitled", slug: a.slug, live: !!a.published } : null,
      parent: p ? { name: p.author_name, content: p.content } : null,
      wantsMail: mail && !mail.error ? mail.data.some((m) => m.comment_id === r.id) : null,
    };
  });

  const failed = read.error ?? pending.error ?? approved.error ?? spam.error;
  const narrowed = !!(article || search);
  const untouched = !counts.all && !narrowed;

  return (
    <>
      <PageHead title="Comments" sub={untouched || failed ? "What readers write under your articles." : "What readers write under your articles. It goes live as soon as it is sent."} />

      {failed ? (
        <Notice tone="bad" title="The comments can’t be read" action={<Again />}>{failed.message || "The database did not answer."}</Notice>
      ) : untouched ? (
        <Card>
          <Empty icon="comments" title="No comments yet" action={<a className={btn()} href="/" target="_blank" rel="noopener"><Icon name="out" size={18} />Open the site</a>}>
            A reader’s comment goes live as soon as it is sent. It then appears here, where you can answer it, hide it or mark it as spam.
          </Empty>
        </Card>
      ) : (
        <>
          <Tabs label="Which comments" open={show} tabs={TABS.map((t) => ({ key: t.show, label: t.label, count: counts[t.show], href: address({ show: t.show, article, q: typed }) }))} />
          <div className="adm-tools co-tools">
            <SearchComments q={typed.trim()} show={asked} article={article} />
            {article && (
              <Link className="adm-chip co-about" href={address({ show: asked, q: typed })} scroll={false}>
                <span className="adm-clip">Under “{about?.data?.title || "a deleted article"}”</span><Icon name="close" size={15} /><span className="adm-vh">Show all articles again</span>
              </Link>
            )}
            {about?.data?.published && <a className="adm-link co-site" href={`/p/${encodeURIComponent(about.data.slug)}#lbCommentsSection`} target="_blank" rel="noopener">See them on the site</a>}
          </div>
          {cards.length ? (
            <>
              <Inbox cards={cards} nodes={(threads?.data ?? rows) as Node[]} show={show} mailWorks={readSettings().email} oneArticle={!!article} />
              {pages > 1 && (
                <nav className="adm-pager" aria-label="Pages">
                  {page > 1 ? <Link className={btn("", true)} href={address({ show, article, q: typed, page: page - 1 })}><Icon name="back" size={16} />Newer</Link> : <span />}
                  <span className="num">Page {page} of {pages}</span>
                  {page < pages ? <Link className={btn("", true)} href={address({ show, article, q: typed, page: page + 1 })}>Older<Icon name="next" size={16} /></Link> : <span />}
                </nav>
              )}
            </>
          ) : (
            <Card>
              {narrowed
                ? counts.all
                  ? <Empty icon={show === "pending" ? "live" : "comments"} title={NONE[show].title} action={<Link className={btn()} href={address({ show: "all", article, q: typed })}>{counts.all === 1 ? "Show the one under another tab" : `Show the ${counts.all} under the other tabs`}</Link>}>{typed ? "Not among the comments that match your search." : "Not under this article."}</Empty>
                  : <Empty icon="search" title="No comments found" action={<Link className={btn()} href={address({ show: asked })}>Show all comments</Link>}>{typed ? "Try fewer words, or part of a name." : "Nobody has commented on this article yet."}</Empty>
                : <Empty icon={show === "pending" ? "live" : "comments"} title={NONE[show].title}>{NONE[show].says}</Empty>}
            </Card>
          )}
        </>
      )}
    </>
  );
}
