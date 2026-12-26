-- Replace 0022's dispatcher in place. Keep the scheduler, delivery receipts,
-- and historical flags intact. No credentials or external accounts are changed.
-- A successful site and email sweep completes the hour on its own.
alter table public.longform_articles alter column linkedin_posted drop default;
alter table public.microblog alter column linkedin_posted drop default;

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
  if mode='check' then hour_slot := now(); end if;
  if mode='publish' then
    -- No overlapping hourly turns when the previous hour is delayed.
    if exists(select from public.publishing_ticks where kind='publish' and started_at > now()-interval '5 minutes' and finished_at is null) then return null; end if;
    -- Only retry if the website or email sweep did not complete successfully.
    insert into public.publishing_ticks as p(slot,kind,ticket) values(hour_slot,mode,stamp)
      on conflict(kind,slot) do update set issued_at=now(),ticket=stamp,attempts=p.attempts+1,started_at=null,finished_at=null
      -- Compare scheduled minutes. Small differences in pg_cron startup latency
      -- must not turn a ten-minute retry into a fifteen-minute wait.
      where p.attempts<3 and date_trunc('minute',p.issued_at)<=date_trunc('minute',now())-interval '10 minutes'
        and p.sweep_ok is not true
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
