# Backlog — deferred features & gaps

Prioritized list from the July 2026 gap audit. Items here were intentionally
scoped OUT of the reliability/security/observability remediation (see
`docs/upgrade-rollout.md` and the git history around that work). Grouped by
theme; roughly high → low within each.

## Admin observability pages
`/admin/health` shows whether each automatic job works, from what the job leaves
behind, and `/admin/newsletter` lists past newsletters and the emails about
single articles. Still open:
- **Reply notifications** — show `comment_reply_notification_log` as well, and a
  button that starts the sweep by hand (today: "Run workflow" on GitHub).
- **Chat usage & limits** — read `chat_ip_usage`: request volume, top IPs,
  currently-blocked IPs; a lever to adjust the per-IP ceiling.
- **LinkedIn publish history** — what posted / failed / is queued, from the
  `linkedin_posted` flags on `longform_articles` and `microblog` (today this is
  SQL-only).
- **Embeddings** — `/admin/health` counts the articles without one and names the
  newest; a button that prepares all of them is missing.

## Newsletter & subscribers
- **Bounces** — `bulletin_log` knows how many were sent, not how many arrived.
  Needs a webhook from the email service.
- **Changing lists between rounds** — a newsletter goes out 90 people at a time,
  and someone who leaves the list between two rounds shifts it by one. Needs a
  table of who got which run.

## Editor workflow
- **Archive / soft-delete** — currently only hard delete exists; add an archived
  state (needs a migration).
- **Pictures in articles** — the public page shows none; the editor says so.
- **Votes that arrive during a save** — correcting a live poll reads its votes
  just before it saves. A vote in between is lost; closing that needs a database
  function.

## Platform / hardening
- **CSP header** — `next.config.ts` deliberately omits Content-Security-Policy
  pending a strategy (inline styles/scripts inventory first). Biggest remaining
  header gap.
- **Error-aggregation service** — logs currently go to Vercel stdout only
  (`lib/log.ts` `logEvent`). A Sentry-class sink would add alerting + history;
  deliberately not added in the observability pass (stdout is greppable for now).
- **Activity-log retention** — `activity_log` grows unbounded; add a prune
  (mirror the 60-day `article_view_daily` prune in `/api/db-keepalive`).
- **Per-recipient delivery records** — would let the notification reclaim resume
  without re-sending a whole batch (the current accepted trade-off; see the
  `resolveClaim` comments in `lib/newsletter/notify.ts`).
