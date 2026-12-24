"use client";
import Link from "next/link";
import Icon from "@/components/admin/Icon";
import { Button, Empty, btn } from "@/components/admin/kit";
import { CLEARED, total, type Counts, type ListState } from "@/lib/admin/article-list";
import type { Go } from "./Articles";

const KIND = { "": "articles", live: "live articles", scheduled: "scheduled articles", draft: "drafts" };

/** What stands in the list's place when it is empty, and the way on from there. */
export default function Nothing({ state, library, go }: { state: ListState; library: Counts; go: Go }) {
  const write = <Link className={btn()} href="/admin/write"><Icon name="write" size={18} />Write an article</Link>;
  const all = <Button onClick={() => go({ ...CLEARED, status: "" })}>See all articles</Button>;
  const inside = state.category ? ` in ${state.category}` : "";
  const what = (
    !total(library) ? <Empty icon="write" title="No articles yet" action={<Link className={btn("primary")} href="/admin/write"><Icon name="write" size={18} />Write the first one</Link>}>The first one starts as a draft that only you can see. It stays here until you publish it or give it a day.</Empty>
    : state.q ? (
      <Empty icon="search" title={`Nothing found for “${state.q}”`} action={
        <>
          {(state.status || state.needs || state.category) && <Button onClick={() => go({ ...CLEARED, q: state.q, status: "" })}>Search all articles</Button>}
          <Button onClick={() => go({ q: "" })}>Clear the search</Button>
        </>
      }>{state.status || state.needs || state.category ? `Only ${KIND[state.status]}${inside}${state.needs === "category" ? " without a category" : state.needs ? " with something missing" : ""} were searched.` : "Neither a title nor a text has these words. Fewer words find more."}</Empty>
    )
    : state.needs === "category" ? <Empty icon="live" tone="ok" title={state.status ? `None of the ${KIND[state.status]} lacks a category` : "Every article has its category"} action={all}>Nothing is left to sort.</Empty>
    : state.needs === "details" ? <Empty icon="live" tone="ok" title={`Nothing is missing${inside}`} action={all}>{state.status || inside ? `All ${KIND[state.status]}${inside} have` : "Every article has"} an excerpt, a summary and tags.</Empty>
    : state.category ? <Empty icon="folder" title={`No ${KIND[state.status]}${inside}`} action={<Button onClick={() => go({ category: "" })}>See every category</Button>} />
    : state.status === "scheduled" ? <Empty icon="clock" title="Nothing is scheduled" action={library.drafts ? <Button onClick={() => go({ status: "draft" })}>See the drafts</Button> : write}>Give an article a day and an hour when you save it, and it waits here until then.</Empty>
    : state.status === "draft" ? <Empty icon="draft" title="No drafts" action={write}>What you save without publishing is kept here until it is ready.</Empty>
    : <Empty icon="articles" title="Nothing is live yet" action={library.drafts ? <Button onClick={() => go({ status: "draft" })}>See the drafts</Button> : write}>Published articles show here with their views.</Empty>
  );
  return <div className="adm-card">{what}</div>;
}
