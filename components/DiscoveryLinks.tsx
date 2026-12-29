"use client";

import Link from "next/link";
import { startTransition, useCallback, useEffect, useState } from "react";
import { tagWeight, type ArchiveRow, type TagCount } from "@/lib/archive";

// Keep real anchors in the initial HTML. Grouping the interactive links lets
// Next serialize compact rows, instead of repeating the entire component tree
// for thousands of items in the page and every cached RSC payload. Scrolling
// long lists must not start rendering hundreds of unread articles or topics.
function TagCloud({ counts }: { counts: TagCount[] }) {
  const max = Math.max(1, ...counts.map(t => t.count));
  return counts.map(({ tag, count }) => (
    <Link
      key={tag}
      prefetch={false}
      className="lb-tag-cloud-chip"
      href={`/tag/${encodeURIComponent(tag)}`}
      style={{ fontSize: tagWeight(count, max) }}
    >
      {tag} <span className="lb-tag-cloud-count">{count}</span>
    </Link>
  ));
}

type Topics = {
  shared: TagCount[];
  direct: { slug: string; label: string }[];
};

export function TopicLinks({ shared, direct, fetchAll }: Topics & { fetchAll?: boolean }) {
  const [all, setAll] = useState<Topics | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const filter = useCallback((text: string) => {
    const value = text.trim().toLowerCase();
    if (!value) setFailed(false);
    startTransition(() => setQuery(value));
  }, []);
  // The search box can accept typing before React hydrates the long directory.
  // Read any pending text once as the input attaches, then follow normal edits.
  const syncInput = useCallback((input: HTMLInputElement | null) => {
    if (input?.value) filter(input.value);
  }, [filter]);
  const needsTopics = !!(fetchAll && query && !all);
  useEffect(() => {
    if (!needsTopics) return;
    const controller = new AbortController();
    fetch("/api/topics", { signal: controller.signal })
      .then(async res => {
        if (!res.ok) throw new Error();
        setAll(await res.json());
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [needsTopics]);
  if (all && query) ({ shared, direct } = all);
  const groups = query ? shared.filter(t => t.tag.toLowerCase().includes(query)) : shared;
  const articles = query ? direct.filter(a => a.label.toLowerCase().includes(query)) : direct;
  const matches = groups.length + articles.length;
  return (
    <>
      <noscript><style>{".lb-topic-filter { display: none }"}</style></noscript>
      <div className="lb-topic-filter">
        <label htmlFor="topic-filter">Find a topic</label>
        <input
          id="topic-filter"
          type="search"
          placeholder="Try payments or AI"
          ref={syncInput}
          onChange={event => filter(event.currentTarget.value)}
        />
        <span role="status">
          {needsTopics ? (failed ? "Use the letter links above or clear the field and try again." : "Looking up topics…") : query && (matches ? `${matches} matching ${matches === 1 ? "link" : "links"}` : "No matches. Try a shorter search.")}
        </span>
      </div>
      {groups.length > 0 && (
        <section aria-labelledby="topic-collections">
          {articles.length > 0 && <a className="lb-topic-jump" href="#single-topics">Skip to single-article topics ↓</a>}
          <h2 id="topic-collections">Topics with several articles</h2>
          <div className="lb-tag-cloud"><TagCloud counts={groups} /></div>
        </section>
      )}
      {articles.length > 0 && (
        <section aria-labelledby="single-topics">
          <h2 id="single-topics" tabIndex={-1}>Single-article topics</h2>
          <p>Each link opens one article covering the topics listed together.</p>
          <ul className="lb-topic-list">
            {articles.map(({ slug, label }) => (
              <li key={slug}><a href={`/p/${slug}`}>{label}</a></li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export function ArchiveLinks({ rows }: { rows: (ArchiveRow & { date: string })[] }) {
  return (
    <ul>
      {rows.map(a => (
        <li key={a.slug}>
          <Link href={`/p/${a.slug}`} prefetch={false} className="lb-archive-item">
            <time className="lb-archive-date" dateTime={a.created_at}>
              {a.date}
            </time>
            <span className="lb-archive-title">{a.title}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
