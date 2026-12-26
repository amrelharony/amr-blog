# Hourly publishing

Supabase Cron publishes due Fintech Bilinguals articles and thoughts. The
[production worker](../app/api/publishing/hourly/route.ts) refreshes the site
and handles instant article emails. The twice-monthly newsletter runs on a
separate Vercel schedule.

Readers can choose **Share on LinkedIn** on an article. Publishing never
automatically shares a post. The hourly job needs no social account or GitHub
workflow.

## Check a run

Open **Admin → Health → Scheduled publishing** and choose **Check again**.
Health uses completed production reports. A failed sweep is flagged immediately
and a successful report becomes stale after 90 minutes.

In the production Supabase SQL editor, check the job and its recent reports.

```sql
select jobname, schedule, active
from cron.job
where jobname = 'fintech-hourly-publishing';

select slot, attempts, issued_at, started_at, finished_at, sweep_ok,
       summary #>> '{sweep,publishOk}' as publish_ok,
       summary #>> '{sweep,notificationsOk}' as notifications_ok
from public.publishing_ticks
where kind = 'publish'
order by slot desc
limit 24;
```

Look for one row per UTC hour with a finish time and `sweep_ok = true`.
The historical `linkedin_ok` column has no effect on retries or health.
A successful sweep may have had nothing due. Confirm individual articles on
the site and check delivery separately in the email provider's records.

## Install or upgrade

1. For an existing installation, keep the named job active and upgrade in
   place. Skip 0022 if it is already installed. Keep the schedule and delivery
   records intact.
2. For a fresh installation, apply
   [migration 0022](../db/migrations/0022_fintech_hourly_publishing.sql)
   as the database owner on production. It installs `pg_cron`, `pg_net`, the
   dispatcher and protected tables. Stop at the comment before replacing
   `public.publish_scheduled_posts()` until the service-role publisher is live.
3. Confirm Vercel production has the Supabase URL and anonymous key,
   `SUPABASE_SERVICE_ROLE_KEY` and `RESEND_API_KEY`. Retain `CRON_SECRET` for
   the separate protected routes. Hourly requests use single-use tickets.
4. Deploy the website and email worker to production. Finish any remaining
   function and grants in 0022, then apply
   [migration 0023](../db/migrations/0023_disable_linkedin_scheduler.sql).
   This replaces the dispatcher in place. New installations should pass the
   check below before activation.

### Verify without sending email

Run the first statement on its own. The request is dispatched once the
transaction commits.

```sql
select fintech_jobs.tick('check');
```

Match the returned request ID to a finished check with `sweep_ok = true`.

```sql
select request_id, issued_at, finished_at, sweep_ok
from public.publishing_ticks
where kind = 'check'
order by issued_at desc
limit 5;
```

This verifies the database-to-worker connection, ticket handling and an article
read. It creates a check report without publishing content or sending email.
It does not test mail delivery.

### Activate a new installation

Review pending content and recipients. **Activation enables real delivery.**
Skip registration if the job already exists. Otherwise register it once.

```sql
select cron.schedule('fintech-hourly-publishing','*/5 * * * *','select fintech_jobs.tick();');
```

Confirm the first completed production row and check the next UTC hour.

## Retries and recovery

- Supabase Cron wakes every five minutes. The dispatcher allows **three attempts
  total per UTC hour** for a failed or unfinished sweep, at least ten scheduled
  minutes apart. A successful sweep completes the hour. Each dispatch gets a
  single-use ticket valid for four minutes at `POST /api/publishing/hourly`.
- If a report has no start or finish time, compare the attempt with the Cron
  history and Vercel logs for that hour. SQL publishes due content before
  calling the worker, so a page can already be live while notifications are
  pending. Check the page and pending deliveries before intervening.
- The [sweep](../lib/publishing/sweep.ts) checks recent scheduled articles and
  resumes unfinished batches from `article_notification_log`. An inactive
  in-progress claim can be reclaimed after two hours. Preserve the notification
  log and per-recipient idempotency keys. Provider acceptance alone cannot
  confirm inbox delivery.
- For routine tests use the check above or isolated fixtures with a mail stub.
  The owner-only probe sends a real email once. Never delete its permanent
  receipt or replay it. Check and probe rows do not affect production health.
  Other reports are pruned after 45 days.
