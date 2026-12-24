-- Close what the public key could still do, and four faults next to it.
-- Found and reproduced on a private copy on 2026-12-24. Not applied to production yet;
-- nothing in the app waits for it. Paste it as one transaction (begin; … commit;).

-- 1. Newsletter. Anyone could insert subscribers who were already confirmed, and the
--    sign-up functions gave the caller the confirmation token, so anyone could confirm
--    a stranger's address. The site now signs people up on its server
--    (app/api/newsletter/confirm), so the browser needs none of this.
drop policy if exists "Anyone can subscribe to newsletter" on public.newsletter_subscribers;
revoke insert, update, delete, truncate on public.newsletter_subscribers from anon;
revoke insert, truncate on public.newsletter_subscribers from authenticated;
revoke execute on function public.subscribe_newsletter(text) from public, anon, authenticated;
revoke execute on function public.subscribe_newsletter(text, text, text) from public, anon, authenticated;
revoke execute on function public.subscribe_newsletter_v2(text, text, text, text) from public, anon, authenticated;

-- 2. Draft reviews. Both rules tested only the expiry date, never the token, so anyone
--    could list every open review link and rewrite its feedback. Reviewers go through
--    add_review_comment and the server, which need neither rule.
drop policy if exists "Public can read reviews by token" on public.article_reviews;
drop policy if exists "Anyone can add review comments" on public.article_reviews;

-- Feedback on an expired link was thrown away while the page said it was saved.
CREATE OR REPLACE FUNCTION public.add_review_comment(p_token text, p_reviewer text, p_comment_text text, p_paragraph_index integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF length(btrim(coalesce(p_comment_text, ''))) NOT BETWEEN 1 AND 4000 THEN
    RAISE EXCEPTION 'feedback must be 1 to 4000 characters';
  END IF;
  PERFORM check_rate_limit('review_comment:' || _client_ip(), 5, 60);
  UPDATE public.article_reviews
  SET comments = comments || jsonb_build_array(jsonb_build_object(
    'text', btrim(p_comment_text),
    'reviewer', left(coalesce(nullif(btrim(p_reviewer), ''), 'Reviewer'), 80),
    'paragraph_index', p_paragraph_index,
    'created_at', now()
  ))
  WHERE review_token = p_token AND expires_at > now();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'review link invalid or expired';
  END IF;
END;
$function$;

-- 3. Reactions and likes. One call could set a count to any number, or add any text as
--    a reaction. The site only ever sends 1 or -1.
CREATE OR REPLACE FUNCTION public.update_article_reactions(p_article_id uuid, p_reaction_key text, p_delta integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  result JSONB;
BEGIN
  IF p_delta IS NULL OR p_delta NOT IN (-1, 1) OR p_reaction_key IS NULL OR p_reaction_key <> ALL (array['heart', 'fire', 'bulb', 'clap', 'target']) THEN
    RAISE EXCEPTION 'invalid reaction';
  END IF;
  PERFORM check_rate_limit('art_react:' || _client_ip(), 10, 60);
  UPDATE public.longform_articles
  SET reactions = jsonb_set(
    COALESCE(reactions, '{}'),
    ARRAY[p_reaction_key],
    to_jsonb(GREATEST(0, COALESCE((reactions->>p_reaction_key)::int, 0) + p_delta))
  )
  WHERE id = p_article_id AND published
  RETURNING reactions INTO result;
  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_microblog_reactions(p_post_id uuid, p_reaction_key text, p_delta integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  result JSONB;
BEGIN
  IF p_delta IS NULL OR p_delta NOT IN (-1, 1) OR p_reaction_key IS NULL OR p_reaction_key <> ALL (array['heart', 'fire', 'bulb', 'clap', 'target']) THEN
    RAISE EXCEPTION 'invalid reaction';
  END IF;
  PERFORM check_rate_limit('mb_react:' || _client_ip(), 10, 60);
  UPDATE public.microblog
  SET reactions = jsonb_set(
    COALESCE(reactions, '{}'),
    ARRAY[p_reaction_key],
    to_jsonb(GREATEST(0, COALESCE((reactions->>p_reaction_key)::int, 0) + p_delta))
  )
  WHERE id = p_post_id AND published
  RETURNING reactions INTO result;
  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.like_article_comment(p_comment_id uuid, p_delta integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  result INTEGER;
BEGIN
  IF p_delta IS NULL OR p_delta NOT IN (-1, 1) THEN
    RAISE EXCEPTION 'invalid like';
  END IF;
  PERFORM check_rate_limit('like_comment:' || _client_ip(), 10, 60);
  UPDATE public.article_comments
  SET likes = GREATEST(0, COALESCE(likes, 0) + p_delta)
  WHERE id = p_comment_id AND status = 'approved'
  RETURNING likes INTO result;
  RETURN result;
END;
$function$;

-- 4. The limits per visitor believed an address that the caller can type. Cloudflare,
--    in front of Supabase, sets cf-connecting-ip itself.
CREATE OR REPLACE FUNCTION public._client_ip()
 RETURNS text
 LANGUAGE plpgsql
 STABLE
AS $function$
BEGIN
  RETURN COALESCE(
    nullif(current_setting('request.headers', true)::json->>'cf-connecting-ip', ''),
    split_part(current_setting('request.headers', true)::json->>'x-forwarded-for', ',', 1),
    'unknown'
  );
END;
$function$;

-- 5. Three owner-only functions let callers without a session in: NULL <> 'x' is NULL,
--    which IF takes as false.
CREATE OR REPLACE FUNCTION public.get_aggregate_reading_stats()
 RETURNS TABLE(article_id uuid, progress real, time_spent integer, completed boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF auth.uid()::text IS DISTINCT FROM '82dd079f-de7b-477b-84eb-6d34d9eded05' THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  RETURN QUERY
    SELECT rh.article_id, rh.progress, rh.time_spent, rh.completed
    FROM public.reading_history rh;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_admin_site_visits(p_since timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS TABLE(created_at timestamp with time zone, country text, device text, browser text, is_mobile boolean, referrer text, page_url text, session_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF auth.uid()::text IS DISTINCT FROM '82dd079f-de7b-477b-84eb-6d34d9eded05' THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  RETURN QUERY
    SELECT sv.created_at, sv.country, sv.device,
           sv.browser, sv.is_mobile, sv.referrer,
           sv.page_url, sv.session_id
    FROM public.site_visits sv
    WHERE (p_since IS NULL OR sv.created_at >= p_since)
    ORDER BY sv.created_at ASC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.flag_article_comment(p_comment_id uuid, p_flagged boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF auth.uid()::text IS DISTINCT FROM '82dd079f-de7b-477b-84eb-6d34d9eded05' THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  UPDATE public.article_comments SET flagged = p_flagged WHERE id = p_comment_id;
END;
$function$;

-- 6. A commenter could still appear as the owner with two spaces or an invisible
--    character in the name, and article comments took names of any length. Now only
--    the letters are compared.
CREATE OR REPLACE FUNCTION public.post_article_comment(p_article_id uuid, p_parent_id uuid, p_author text, p_content text, p_notify_email text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_admin constant text := '82dd079f-de7b-477b-84eb-6d34d9eded05';
  v_uid uuid := auth.uid();
  v_recent int;
  v_id uuid;
  v_content text := btrim(p_content);
  v_email text := lower(btrim(coalesce(p_notify_email, '')));
begin
  if v_uid is null then
    raise exception 'must be signed in to comment';
  end if;
  if length(v_content) < 1 or length(v_content) > 4000 then
    raise exception 'comment must be 1 to 4000 characters';
  end if;
  -- notify email is optional; when present it must look like one address
  if v_email <> '' and (length(v_email) > 254 or v_email !~ '^[^@[:space:]]{1,64}@[^@[:space:]]{1,190}\.[a-z]{2,24}$') then
    raise exception 'invalid notification email';
  end if;
  -- only published articles accept comments (drafts never render publicly)
  if not exists (select 1 from public.longform_articles where id = p_article_id and published) then
    raise exception 'article not available for comments';
  end if;
  -- a reply's parent must be a real, STILL-APPROVED comment on the SAME article, so a
  -- reply can't be attached to a thread the admin has hidden (pending/spam).
  if p_parent_id is not null and not exists (
    select 1 from public.article_comments
    where id = p_parent_id and article_id = p_article_id and status = 'approved'
  ) then
    raise exception 'invalid parent comment';
  end if;
  -- the owner's display name is reserved (badge is author_id-driven, but block the
  -- name too so plain-text impersonation of the owner is impossible)
  if (v_uid)::text is distinct from v_admin
     and regexp_replace(lower(normalize(coalesce(p_author, ''), nfkc)), '[^a-z0-9]', '', 'g') = 'amrelharony' then
    raise exception 'that name is reserved';
  end if;
  -- max 5 comments per author per 10 minutes
  select count(*) into v_recent
  from public.article_comments
  where author_id = v_uid and created_at > now() - interval '10 minutes';
  if v_recent >= 5 then
    raise exception 'rate limit: too many comments, please slow down';
  end if;
  insert into public.article_comments (article_id, parent_id, author_name, content, author_id, status)
  values (p_article_id, p_parent_id,
          left(coalesce(nullif(btrim(regexp_replace(p_author, '\s+', ' ', 'g')), ''), 'Anonymous'), 80), v_content, v_uid, 'approved')
  returning id into v_id;
  -- store the opt-in inside this DEFINER body so the email never transits an
  -- anon-writable table
  if v_email <> '' then
    insert into public.comment_subscriptions (comment_id, email)
    values (v_id, v_email)
    on conflict (comment_id) do nothing;
  end if;
  return v_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.post_microblog_comment(p_post_id uuid, p_author text, p_content text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_admin   constant text := '82dd079f-de7b-477b-84eb-6d34d9eded05';
  v_uid     uuid := auth.uid();
  v_recent  int;
  v_id      uuid;
  v_content text := btrim(p_content);
  v_author  text := left(coalesce(nullif(btrim(regexp_replace(p_author, '\s+', ' ', 'g')), ''), 'Visitor'), 80);
begin
  if v_uid is null then
    raise exception 'must be signed in to comment';
  end if;
  if length(v_content) < 1 or length(v_content) > 4000 then
    raise exception 'comment must be 1 to 4000 characters';
  end if;
  -- only published, already-due posts accept comments
  if not exists (
    select 1 from public.microblog
    where id = p_post_id and published and (scheduled_at is null or scheduled_at <= now())
  ) then
    raise exception 'post not available for comments';
  end if;
  -- the owner's display name is reserved (badge is author_id-driven, but block the
  -- name too so plain-text impersonation of the owner is impossible)
  if (v_uid)::text is distinct from v_admin
     and regexp_replace(lower(normalize(coalesce(p_author, ''), nfkc)), '[^a-z0-9]', '', 'g') = 'amrelharony' then
    raise exception 'that name is reserved';
  end if;
  -- max 5 comments per author per 10 minutes
  select count(*) into v_recent
  from public.microblog_comments
  where author_id = v_uid and created_at > now() - interval '10 minutes';
  if v_recent >= 5 then
    raise exception 'rate limit: too many comments, please slow down';
  end if;
  insert into public.microblog_comments (post_id, author, content, author_id)
  values (p_post_id, v_author, v_content, v_uid)
  returning id into v_id;
  return v_id;
end;
$function$;

-- 7. A scheduled article went live with the date it was written on, so it appeared far
--    down the lists and the digest never included it. It now gets the time it goes live. Scheduled Thoughts never went live.
CREATE OR REPLACE FUNCTION public.publish_scheduled_posts()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  UPDATE public.longform_articles
  SET published = true, created_at = now()
  WHERE published = false
    AND scheduled_at IS NOT NULL
    AND scheduled_at <= now();
  UPDATE public.microblog
  SET published = true, created_at = now()
  WHERE published = false
    AND scheduled_at IS NOT NULL
    AND scheduled_at <= now();
END;
$function$;

-- 8. A Thought with comments could not be deleted.
alter table public.microblog_comments drop constraint microblog_comments_post_id_fkey;
alter table public.microblog_comments add constraint microblog_comments_post_id_fkey
  foreign key (post_id) references public.microblog(id) on delete cascade;
