-- Integration checks for an isolated test database with migrations 0022 and 0023.
-- Use the database owner. The subtransactions roll back both network queue
-- inserts and data changes. Never commit an intermediate fixture by itself.
do $preflight$
begin
  if exists(select from cron.job where jobname='fintech-hourly-publishing' and active)
    then raise exception 'Use a test database without a live scheduler'; end if;
  if not (date_trunc('minute',timestamptz '2026-12-26 13:40:00.225+00')
       <= date_trunc('minute',timestamptz '2026-12-26 13:50:00.195+00')-interval '10 minutes')
    then raise exception 'Cron minute comparison failed'; end if;
end $preflight$;

do $audit$
declare
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid();
 x uuid:=gen_random_uuid(); y uuid:=gen_random_uuid();
begin
 begin
   insert into public.longform_articles(id,slug,title,created_at,published,scheduled_at)
   values (a,'fb-hourly-canary-'||a,'Private schedule check',now()-interval '1 day',false,now()-interval '1 min'),
          (b,'fb-hourly-canary-'||b,'Private future check',now()-interval '1 day',false,now()+interval '1 day');
   insert into public.microblog(id,content,created_at,published,scheduled_at)
   values (x,'fb-hourly-canary-'||x,now()-interval '1 day',false,now()-interval '1 min'),
          (y,'fb-hourly-canary-'||y,now()-interval '1 day',false,now()+interval '1 day');
   if exists(select from public.longform_articles where id in (a,b) and linkedin_posted is not null) or
      exists(select from public.microblog where id in (x,y) and linkedin_posted is not null)
      then raise exception 'Unexpected social queue flag'; end if;
   set local role service_role;
   perform public.publish_scheduled_posts();
   if not exists(select from public.longform_articles where id=a and published and created_at=now()) or
      not exists(select from public.microblog where id=x and published and created_at=now())
      then raise exception 'Missing due content'; end if;
   update public.longform_articles set created_at=now()-interval '1 sec' where id=a;
   update public.microblog set created_at=now()-interval '1 sec' where id=x;
   perform public.publish_scheduled_posts();
   if not exists(select from public.longform_articles where id=b and not published) or
      not exists(select from public.microblog where id=y and not published) or
      not exists(select from public.longform_articles where id=a and published and created_at=now()-interval '1 sec') or
      not exists(select from public.microblog where id=x and published and created_at=now()-interval '1 sec')
      then raise exception 'Repeat or future check failed'; end if;
   raise sqlstate 'ZX901';
 exception when sqlstate 'ZX901' then null;
 end;
 if exists(select from public.longform_articles where id in(a,b)) or exists(select from public.microblog where id in(x,y)) then raise exception 'Rollback failed'; end if;
end $audit$;
select 'due article + thought, future pair, idempotency and rollback passed' as test,
 (select count(*) from public.longform_articles where slug like 'fb-hourly-canary-%') article_residue,
 (select count(*) from public.microblog where content like 'fb-hourly-canary-%') thought_residue;

-- Include the 30 ms clock jitter seen on production, the five-minute guard,
-- the successful component flag and the three-attempt ceiling. No dispatch.
do $audit$
declare
  run public.publishing_ticks;
  job_id uuid;
  stamp timestamptz := date_trunc('minute',now());
begin
  if not pg_try_advisory_xact_lock(69177390791241) then raise exception 'Scheduler busy'; end if;
  begin
    insert into public.publishing_ticks(slot,kind,issued_at,sweep_ok,linkedin_ok,attempts,finished_at)
      values(date_trunc('hour',now(),'UTC'),'publish',stamp-interval '5 minutes',false,false,1,now())
    on conflict (kind,slot) do update set issued_at=excluded.issued_at,attempts=1,
       finished_at=now(),sweep_ok=false,linkedin_ok=false returning id into job_id;
    if fintech_jobs.tick() is not null then raise exception 'Too soon'; end if;
    update public.publishing_ticks set issued_at=stamp-interval '10 minutes'+interval '225 milliseconds' where id=job_id;
    if fintech_jobs.tick() is null then raise exception 'Skipped retry'; end if;
    select * into strict run from public.publishing_ticks where id=job_id;
    if run.attempts<>2 then raise exception 'Lost attempt count'; end if;
    update public.publishing_ticks set issued_at=stamp-interval '10 minutes',sweep_ok=true where id=job_id;
    if fintech_jobs.tick() is not null then raise exception 'Retried a failed social delivery'; end if;
    update public.publishing_ticks set linkedin_ok=null where id=job_id;
    if fintech_jobs.tick() is not null then raise exception 'Repeated successful work'; end if;
    update public.publishing_ticks set sweep_ok=false where id=job_id;
    if fintech_jobs.tick() is null then raise exception 'Missed last attempt'; end if;
    update public.publishing_ticks set issued_at=stamp-interval '10 minutes' where id=job_id;
    if fintech_jobs.tick() is not null then raise exception 'Too many retries'; end if;
    raise sqlstate 'ZX901';
  exception when sqlstate 'ZX901' then null;
  end;
end $audit$;
select 'retry boundaries and rollback passed' test, (select count(*) from net.http_request_queue where url like '%/api/publishing/hourly') test_requests;
