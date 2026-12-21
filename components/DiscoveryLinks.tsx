"use client";

import Link from "next/link";
import { tagWeight, type ArchiveRow, type TagCount } from "@/lib/archive";

// Keep real anchors in the initial HTML. Grouping the interactive links lets
// Next serialize compact rows, instead of repeating the entire component tree
// for thousands of items in the page and every cached RSC payload. Scrolling
// long lists must not start rendering hundreds of unread articles or topics.
export function TagCloud({ counts }: { counts: TagCount[] }) {
  const max = counts[0]?.count ?? 1;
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
