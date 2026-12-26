# Hourly publishing and LinkedIn

Supabase Cron publishes due articles and thoughts on Fintech Bilinguals. The production
Vercel worker refreshes pages, processes instant article emails and shares eligible
items on one personal LinkedIn account. GitHub Actions handles manual checks and
credential updates. The twice-monthly newsletter has its own Vercel schedule.

## Check a run

Open **Admin → Health** and choose **Check again**. Scheduled publishing and
LinkedIn have separate results. A failed step is flagged immediately. A successful
result becomes stale after 90 minutes. Missing reports show as unverified or pending.
Only completed production reports with a result for that step count.

In the production Supabase SQL editor, inspect the schedule and recent hours.

```sql
select jobname, schedule, active
from cron.job
where jobname = 'fintech-hourly-publishing';

select slot, attempts, issued_at, started_at, finished_at, sweep_ok, linkedin_ok,
       summary #>> '{linkedin,uncertain}' as uncertain_posts,
       summary #>> '{sweep,notificationsOk}' as notifications_ok
from public.publishing_ticks
where kind = 'publish'
order by slot desc
limit 24;
```

Read timestamps in UTC. Look for one row per hour with a finish time and both
flags true. A successful Cron invocation can be a no-op or a dispatch. A successful
worker run can have an empty queue. Verify any specific delivery separately.

## Install and activate

1. Apply [migration 0022](../db/migrations/0022_fintech_hourly_publishing.sql)
   as the database owner on the production project. It installs `pg_cron`,
   `pg_net`, the private dispatch function and protected tables. Stop at the
   comment before replacing `public.publish_scheduled_posts()` if the service-role
   publisher is not deployed yet. The migration leaves scheduling inactive.
2. Check the following settings. Keep secret values out of source control,
   workflow logs, shell history, chat and screenshots.

   | Where | Settings |
   | --- | --- |
   | Vercel production | Existing Supabase URL and anonymous key, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY` and `CRON_SECRET` |
   | Vercel production only | `PUBLISHING_WRAP_KEY`, a stable random 32-byte key encoded as 64 hexadecimal characters |
   | GitHub Actions repository secrets | `CRON_SECRET` matching Vercel, `LINKEDIN_ACCESS_TOKEN` and `LINKEDIN_PERSON_URN` for the same person |

3. Deploy the new routes and service-role sweep to production. Finish the final
   function and grants in 0022. Verify that the [workflow](../.github/workflows/publish-linkedin.yml)
   on `master` is manual only and any older publishing runs have ended.
4. Provision LinkedIn as described below. Run the workflow again with
   `provision=false`. Both diagnostics must pass.
5. Verify the database-to-worker path with this **check-only** dispatch. Run the
   first statement on its own so the transaction commits before checking the report.

   ```sql
   select fintech_jobs.tick('check');
   ```

   ```sql
   select request_id, issued_at, finished_at, sweep_ok, linkedin_ok
   from public.publishing_ticks
   where kind = 'check'
   order by issued_at desc
   limit 1;
   ```

   Match the returned request ID. Wait for a finish time and both flags true.
   This checks access, identity and queue reads without publishing, sending mail
   or posting to LinkedIn. It cannot establish mail delivery or posting permission.
6. Review pending content and recipients. **Activation enables real delivery.**
   Once the deployment and checks pass, register the named job once.

   ```sql
   SELECT cron.schedule('fintech-hourly-publishing','*/5 * * * *','select fintech_jobs.tick();');
   ```

7. Confirm the first completed production row and check the following hour.
   To pause future dispatches during an incident, disable the named job in
   Supabase Cron. Let in-flight requests finish before reconciling deliveries.

## Provision or renew LinkedIn

The [manual workflow](../.github/workflows/publish-linkedin.yml) runs only from
`master`. Its default diagnostics use `CRON_SECRET` to authenticate to Vercel.
They call `GET /api/db-keepalive` with `X-Check-Only: true` and
`POST /api/publishing/provision` with `action: check`. The keepalive route is
read-only. Hourly dispatch uses a separate, single-use ticket.

1. Obtain a token for the intended member with posting access. The local
   [OAuth helper](../scripts/linkedin-auth.mjs) uses `LINKEDIN_CLIENT_ID`,
   `LINKEDIN_CLIENT_SECRET` and a registered redirect URL (default
   `http://localhost:8765/callback`). It requests `openid profile email w_member_social`.
   Use a private terminal because the helper prints credentials.
2. Save only the member's access token and matching person URN in the two
   LinkedIn repository secrets. Use the GitHub secrets UI. Verify the account
   before first use. Provisioning refuses a different person once configured.
3. In **Actions**, open **Check or provision hourly publishing**, choose **Run workflow** on
   `master` and set `provision=true`. This sends the pair to the production
   `POST /api/publishing/provision` endpoint. The server verifies the identity
   and queue reads, encrypts the pair under `PUBLISHING_WRAP_KEY` and reads it
   back from service-only `public.publishing_config`.
4. Run again with the default `provision=false` to check the stored account.
   Production has **no automatic token refresh**. Repeat this process before
   expiry or after revocation. Changing GitHub secrets alone leaves the worker
   using the previously stored pair. Keep the wrapping key stable so existing
   settings remain readable.

## Retries and uncertain outcomes

- **Dispatch.** Cron wakes every five minutes. A unique UTC hour slot gives
  each production hour one row. A successful hour needs no further work.
  An incomplete or failed hour gets up to three attempts total, at least ten
  minutes apart within that hour. Each attempt gets a new ticket for
  `POST /api/publishing/hourly`. The ticket expires after four minutes.
  The worker skips steps already recorded as successful.
- **No start or finish.** Compare the latest attempt with Supabase Cron run
  history and Vercel function logs for that hour. Check the canonical production
  URL and service access. SQL publishes due rows before dispatch, so verify
  the article and pending deliveries individually after an outage.
- **LinkedIn.** The [publisher](../scripts/publish-linkedin.mjs) checks the
  preceding 48 hours and attempts at most five items per run, thoughts first.
  It claims each item before posting. A definite rejection releases the claim
  for retry when possible. A timeout, 408, 5xx or lost response leaves the item
  claimed. A positive `uncertain_posts` holds that step for the rest of the
  hour. Check the member’s feed before any manual action. A claimed item can
  have an unknown outcome. Only return a specific item to the queue after
  confirming it was never posted. A later healthy hour cannot settle this.
- **Instant mail.** The [sweep](../lib/publishing/sweep.ts) checks recent scheduled
  articles and resumes unfinished batches from `article_notification_log`.
  A busy claim can be reclaimed after two hours. A rejected address is counted
  separately from accepted mail. On interruption, check the provider history
  and saved progress before intervening. Preserve the log and per-recipient
  idempotency keys. Provider acceptance alone cannot prove inbox receipt.
- **Safe tests.** Use the check-only path above and isolated test fixtures for
  routine verification. The owner-only probe is a separate one-time real
  email with a permanent receipt. Never delete that receipt or replay it.
  Check and probe rows cannot reset production health. Other reports are
  pruned after 45 days.
