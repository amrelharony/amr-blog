-- Apply on Connect, as postgres. Install inactive, then enable from the runbook
-- after testing the Vercel deployment. All timestamps are UTC.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
-- The provider-managed net queue is a transport, never a credential store.
-- A ticket can only start a pre-approved, database-selected, short-lived job once.
-- It has no read access and carries no destination, content or secret.
create schema if not exists fintech_jobs;
revoke all on schema fintech_jobs from public, anon, authenticated, service_role;

create table if not exists public.publishing_ticks (
  id uuid primary key default gen_random_uuid(),
  slot timestamptz not null,
  kind text not null check (kind in ('publish','check','owner_probe')),
  issued_at timestamptz not null default now(),
  request_id bigint,
  ticket uuid unique,
  attempts int not null default 1 check (attempts between 1 and 3),
  started_at timestamptz,
  finished_at timestamptz,
  sweep_ok boolean,
  linkedin_ok boolean,
  summary jsonb,
  probe_address text,
  check (kind='owner_probe' or probe_address is null),
  check (kind<>'owner_probe' or attempts=1),
  unique(kind,slot)
);
alter table public.publishing_ticks enable row level security;
revoke all on public.publishing_ticks from public,anon,authenticated,service_role;
grant select on public.publishing_ticks to service_role;
grant update(ticket,started_at,finished_at,sweep_ok,linkedin_ok,summary,probe_address) on public.publishing_ticks to service_role;
-- Keep a permanent, address-free receipt to prevent a second test.
create unique index if not exists one_owner_check on public.publishing_ticks(kind) where kind='owner_probe';

-- Only the Vercel production runtime holds the key for this sealed configuration.
create table if not exists public.publishing_config (
  name text primary key check (name in ('linkedin','linkedin_oauth')),
  sealed text not null,
  expires_at timestamptz,
  changed_at timestamptz not null default now()
);
alter table public.publishing_config enable row level security;
revoke all on public.publishing_config from public,anon,authenticated,service_role;
grant select,insert,update on public.publishing_config to service_role;

create or replace function fintech_jobs.tick(mode text default 'publish', owner_address text default null)
returns bigint language plpgsql security invoker set search_path='' as $$
declare
  hour_slot timestamptz := date_trunc('hour',now(),'UTC');
  stamp uuid := gen_random_uuid();
  work_id uuid;
  request bigint;
begin
  if mode not in ('publish','check','owner_probe') or mode is null then raise exception 'Invalid publishing mode'; end if;
  if (mode='owner_probe') <> (owner_address is not null) then raise exception 'Invalid probe target'; end if;
  if not pg_try_advisory_xact_lock(69177390791241) then return null; end if;
  -- A browser that closes mid-consent must not leave app credentials behind.
  delete from public.publishing_config
    where name='linkedin_oauth' and changed_at < now()-interval '15 minutes';
  if mode='check' then hour_slot := now(); end if;
  if mode='publish' then
    -- No overlapping hourly turns when the previous hour is delayed.
    if exists(select from public.publishing_ticks where kind='publish' and started_at > now()-interval '5 minutes' and finished_at is null) then return null; end if;
    -- One delivery per hour. Retry only unclaimed/unfinished work or a failed
    -- component, never a successful component. Each retry gets a new ticket.
    insert into public.publishing_ticks as p(slot,kind,ticket) values(hour_slot,mode,stamp)
      on conflict(kind,slot) do update set issued_at=now(),ticket=stamp,attempts=p.attempts+1,started_at=null,finished_at=null
      -- Compare scheduled minutes. Small differences in pg_cron startup latency
      -- must not turn a ten-minute retry into a fifteen-minute wait.
      where p.attempts<3 and date_trunc('minute',p.issued_at)<=date_trunc('minute',now())-interval '10 minutes'
        and (p.sweep_ok is not true or p.linkedin_ok is not true)
      returning id into work_id;
    if work_id is null then return null; end if;
    -- Publish at the source even if the downstream web job cannot be reached.
    perform public.publish_scheduled_posts();
    delete from public.publishing_ticks where kind<>'owner_probe' and slot < now()-interval '45 days';
  else
    insert into public.publishing_ticks(slot,kind,ticket,probe_address)
      values(hour_slot,mode,stamp,owner_address)
      on conflict do nothing returning id into work_id;
    if work_id is null then return null; end if;
  end if;
  select net.http_post(
    url:='https://fintechbilinguals.amrelharony.com/api/publishing/hourly',
    headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||stamp::text),
    body:='{}'::jsonb,timeout_milliseconds:=185000
  ) into request;
  update public.publishing_ticks set request_id=request where id=work_id;
  return request;
end;
$$;
revoke all on function fintech_jobs.tick(text,text) from public,anon,authenticated,service_role;

-- Apply the following section after the site uses the service client for the RPC.
-- Previously an old live function only processed articles, using definer rights.
create or replace function public.publish_scheduled_posts() returns void
language plpgsql security invoker set search_path='' as $$
begin
  update public.longform_articles set published=true,created_at=now()
    where published=false and scheduled_at<=now();
  update public.microblog set published=true,created_at=now()
    where published=false and scheduled_at<=now();
end;
$$;
revoke execute on function public.publish_scheduled_posts() from public,anon,authenticated;
grant execute on function public.publish_scheduled_posts() to service_role;
