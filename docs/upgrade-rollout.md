# Ultra-Refined Upgrade — Rollout Runbook (July 2026)

Ten independently-shippable phases landed in this branch. **All code is
fail-open**: deploying before the manual steps below is safe — each feature
simply stays dormant until its schema/config exists.

## What shipped (no manual steps needed)

| Phase | Feature | Where |
|---|---|---|
| 1 | Copy-link + native share, visible breadcrumbs, skip-to-content + TOC a11y, "Read next" card, "Key takeaways" relabel | article/category/home/tag pages |
| 2 | Server-side syntax highlighting (highlight.js, 15 languages), copy-code buttons, language badges, print stylesheet | markdown pipeline |
| 3 | `/archive` (+ per-year), `/tags`, `/series` (+ per-series), full `/search` page with filters & keyboard nav; nav + palette + sitemap wiring | new routes |
| 7 | `/library` — saves, highlights, history + JSON export/import | new route |
| 8 | PWA: manifest, service worker, `/offline`, offline copies of saved articles | `public/sw.js`, `app/manifest.ts` |
| 10 | Full-content RSS (`content:encoded`), JSON Feed (`/feed.json`), per-tag RSS (`/feed/tag/<tag>`) | feed routes |

## Manual steps, in order

### 0. Probe what's already live (read-only)

Before touching the dashboard, see which steps are actually applied:

```
node scripts/rollout/verify-rollout.mjs
```

It issues only GETs / `stable` RPC probes (never mutates) and prints a
PASS/FAIL/SKIP/MANUAL line per migration, plus embed-function reachability,
backfill counts, and the subscriber frequency split. It detects each migration
by a schema marker; it CANNOT read function bodies, so 0015's
`claim_pending_bulletin` and `get_bulletin_subscribers` show `MANUAL`. As of
2026-07-08, **0011–0015 are all live** — 0011–0014 + embed function + backfills
were confirmed via the probe, and 0015's `claim_pending_bulletin` sent_at fix was
applied to prod on 2026-07-08 (the repo file had also been missing that stamp —
now corrected).

> ✅ **0016, 0017, 0018 and 0020 were applied to production on 2026-12-22** and
> checked in the live database. ⛔ **0019 was skipped on purpose: do not apply it.**
> The live `check_chat_rate_limit()` already does what it was written to fix, and 0019
> would break chat token records. See section 1b. The probe does not cover
> 0016–0020, so use the "Verify" queries there.

### 1. Apply migrations in the Supabase dashboard (SQL editor)

Run in numeric order; each is idempotent (`if not exists` / `create or replace`):

1. `db/migrations/0011_pgvector_embeddings.sql` — pgvector, embedding column, match RPCs *(Phase 4)*
2. `db/migrations/0012_view_rollup_trending.sql` — view rollup trigger + `get_trending_articles` *(Phase 6)*
3. `db/migrations/0013_instant_notifications.sql` — subscriber `frequency`, `subscribe_newsletter_v2`, notification log *(Phase 9)*
   - ⚠ Also edit the live `get_bulletin_subscribers` body (dashboard-managed):
     add `and coalesce(s.frequency, 'digest') = 'digest'` to its WHERE clause
     so instant subscribers aren't double-mailed by the digest.
4. `db/migrations/0014_comment_reply_notifications.sql` — comment subscriptions + `post_article_comment` with `p_notify_email` *(Phase 10)*
5. `db/migrations/0015_bulletin_claim_and_grants.sql` — `claim_pending_bulletin`
   (stamps `sent_at` on claim), the `idx_bulletin_in_progress` concurrency
   guard, and the anon/authenticated EXECUTE revokes on the bulletin RPCs.
   - ✅ Applied to prod 2026-07-08: the corrected `claim_pending_bulletin` (with
     `sent_at = now()` on claim) is live; EXECUTE remains `service_role`-only.
     The repo file previously shipped WITHOUT the sent_at stamp — that one-line
     bug is now fixed in-file too. If re-applying to a fresh environment, this
     file is `create or replace` + idempotent grants, safe to run whole.

### 1b. Later migrations (0016–0021)

Not part of the original ten-phase rollout. 0016, 0017, 0018 and 0020 are live in
production (applied 2026-12-22); they are idempotent and independent. 0019 must not be
applied. Do not re-run 0009, 0012 or 0015 on their own: they restore the older function
bodies that 0018, 0016 and 0017 replaced.

6. `db/migrations/0016_fix_trending_window.sql` — `get_trending_articles` spanned
   `p_days + 1` calendar days (8 days for "Trending this week"), disagreeing with
   the admin view-series chart for the same nominal window.
   - Verify: `select count(*) from get_trending_articles(7, 5);` still returns rows,
     and `pg_get_functiondef('public.get_trending_articles'::regproc)` contains `- 1)`.
7. `db/migrations/0017_bulletin_subscribers_stable_order.sql` — adds the
   `unsubscribe_token` tiebreaker to `get_bulletin_subscribers`. 0015 ordered by
   `created_at` alone, which is not unique, so subscribers sharing a timestamp
   (a bulk import) could be skipped or double-emailed at a page/batch boundary.
   - ⚠ This supersedes the manual dashboard edit described in section 5/5 of
     `scripts/rollout/upgrade-2026-07.sql`. Apply **this file** rather than
     hand-editing the body — hand-editing reintroduces the unstable order. It keeps
     the 0013 `frequency` filter and re-states 0015's grants.
   - Verify: `pg_get_functiondef('public.get_bulletin_subscribers'::regproc)`
     contains BOTH `frequency` and `unsubscribe_token asc`.
8. `db/migrations/0018_chat_ip_rpc_lockdown_and_view_index.sql` — revokes the anon
   EXECUTE on `check_chat_ip_rate_limit` (it takes the IP as an argument, so any
   holder of the public anon key could burn a victim's daily quota), caps the key
   length, and indexes `article_view_daily(day)`, which every read filters on but
   no index covered.
   - Deploy order is free: nothing on this site calls that RPC since `/api/chat` was
     removed in December 2026.
   - Verify: `select has_function_privilege('anon', 'public.check_chat_ip_rate_limit(text,integer)', 'execute');`
     returns `false`, and `\d public.article_view_daily` lists `idx_article_view_daily_day`.
9. ⛔ `db/migrations/0019_chat_session_rate_limit_atomic.sql` — **do not apply.**
   It assumes `check_chat_rate_limit()` only reads a counter that `record_chat_usage`
   moves at the end of the stream. The live, dashboard-managed function (read on
   2026-12-22) does not work that way:
   - It takes a per-user advisory lock, counts the user's `chat_usage` rows, and inserts
     a row when the request is allowed, all in one call. Parallel requests cannot share
     a stale count. The caps are the same: 25/day, 100/week, 300/month.
   - `record_chat_usage` writes the token count to the user's newest `chat_usage` row,
     which only `check_chat_rate_limit()` creates. With 0019 applied, the route stops
     calling that function, so tokens would land on an old row or nowhere.
   - This site has no AI chat since December 2026 and calls none of these functions.
     The chat on amrelharony.com still uses `check_chat_rate_limit()`, `record_chat_usage()`
     and the `chat_usage` table, so leave them in place.
   - If it was applied by mistake:
     `drop function if exists public.check_chat_session_rate_limit();`

10. `db/migrations/0020_longform_tags_gin_index.sql` — GIN index on
    `longform_articles.tags`. Every tag surface (`/tag/<tag>`, `/feed/tag/<tag>`,
    `/api/feed?tag=`) filters with `tags @> '{…}'`, and with no index each render
    was a sequential scan. Crawlers hitting ~9,300 tag pages stacked those scans,
    the likely cause of the Supabase 522 timeouts behind the Nov 2026 `/tag` 500 storm.
    - Deploy order is free: the app's queries are unchanged; they just get faster.
    - Before applying, check nothing equivalent exists under another name:
      `select indexname, indexdef from pg_indexes where tablename = 'longform_articles';`
      (skip the file if a `gin (tags)` index is already listed).
    - Verify: `explain select id from longform_articles where published and tags @> '{"spaving"}';`
      shows `Bitmap Index Scan on idx_longform_articles_tags`.

11. `db/migrations/0021_close_public_writes.sql` — **not applied yet.** Closes what the
    public key could still do: insert confirmed newsletter subscribers, list and rewrite
    draft reviews, set reaction counts to any number, read the owner's reading statistics.
    Also dates scheduled articles by the day they go live.
    - Deploy the app first or alongside: the sign-up form no longer calls
      `subscribe_newsletter_v2` from the browser.
    - Apply it before any page that reads `article_reviews` by token relies on it being private.
    - Verify: `select has_function_privilege('anon', 'public.subscribe_newsletter_v2(text,text,text,text)', 'execute');`
      returns `false`, and `select count(*) from pg_policies where tablename = 'article_reviews';`
      no longer counts "Public can read reviews by token".

12. [0022_fintech_hourly_publishing.sql](../db/migrations/0022_fintech_hourly_publishing.sql)
    adds the private scheduler and publishing reports. Deploy the service-role
    publisher before restricting the existing publishing function.

13. [0023_disable_linkedin_scheduler.sql](../db/migrations/0023_disable_linkedin_scheduler.sql)
    limits hourly processing to site publishing and instant article emails.
    Apply it after 0022. Follow the [hourly publishing runbook](hourly-publishing.md)
    for deployment order, checks and activation.

The older `scripts/rollout/upgrade-2026-07.sql` bundles only 0011–0014 and the
arithmetic from 0016. For a fresh environment, apply the remaining migrations
from `db/migrations/` in the order described above. They include the bulletin
claim, subscriber access restrictions, tag index and hourly publishing.
`check_chat_rate_limit()`, `record_chat_usage()` and the
`chat_usage` table are not in the repo: copy them from the live database.

### 2. Deploy the embeddings Edge Function (Phase 4)

Source: `supabase/functions/embed/index.ts` (built-in gte-small model, no external provider).

```
supabase functions deploy embed --no-verify-jwt
supabase secrets set EMBED_FN_SECRET=<random long string>
```

Then add to Vercel env (and `.env.local`):

```
EMBED_FN_URL=https://<project-ref>.supabase.co/functions/v1/embed
EMBED_FN_SECRET=<same random string>
```

### 3. Backfill scripts (run locally, resumable, paced)

```
# Embeddings for the ~2,905-article corpus (~30–60 min at polite pacing)
node scripts/backfill-embeddings.mjs --limit 20   # spot-check first
node scripts/backfill-embeddings.mjs              # full run

# AI TL;DRs for imported LinkedIn articles (via OpenClaw; ~20/min pacing)
node scripts/backfill-tldr.mjs --limit 20         # REVIEW these 20 before continuing
node scripts/backfill-tldr.mjs --limit 300        # repeat until done
```

Both filter on missing values, so re-running resumes automatically.

### 4. Optional switches

- `SEARCH_HYBRID=1` (Vercel env) — turns on the semantic arm of `/api/search`
  (needs step 2 + 3 embeddings). Off = pure full-text, exactly as before.
- PWA icons `public/icon-192.png` / `icon-512.png` were generated from the
  48px `app/icon.png` — replace with high-res art when convenient.

## Verification checklist (post-deploy)

- Run `node scripts/rollout/verify-rollout.mjs` — 0011–0014 + embed-function
  checks PASS, backfills report "done", and only the two 0015/​bulletin
  function-body items show MANUAL (re-apply 0015 and eyeball those bodies).
- `get_bulletin_subscribers` frequency filter is live: after 0013, a subscriber with `frequency='instant'` must NOT appear in a digest preview (admin newsletter console → Preview shows only digest subscribers).
- Article page: breadcrumbs render; copy-link button copies; TL;DR card says "Key takeaways"; Read-next card appears; code blocks are highlighted with a copy button.
- `/archive`, `/tags`, `/series`, `/search`, `/library` all load; command palette (⌘K) lists them.
- After migration 0011 + backfill: related articles change from recency/tag-based to semantic; `select count(*) from longform_articles where embedding is not null` grows.
- After migration 0012: browse an article, then `select * from article_view_daily order by day desc limit 5` shows the increment; homepage "Trending this week" appears once ≥3 articles have recent views.
- Test migration 0013 in an isolated database with a mail stub. Verify a second
  sweep leaves one `article_notification_log` row and sends no duplicate.
- After applying 0023 and enabling the schedule, verify a completed `publish`
  report in `public.publishing_ticks` with `sweep_ok = true`. See the
  [runbook](hourly-publishing.md) for safe checks and recovery.
- After migration 0014: comment with the email field filled, reply from another browser → exactly one reply notification; unsubscribe link works.
- Feeds: `/feed.xml` items contain `<content:encoded>`; `/feed.json` validates at validator.jsonfeed.org; `/feed/tag/fintech` returns items.
- PWA: DevTools → Application shows the manifest + registered SW; offline mode serves saved articles and `/offline` for everything else; `/admin` and `/api` bypass the SW.
