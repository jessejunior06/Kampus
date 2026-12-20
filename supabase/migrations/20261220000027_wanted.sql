-- Migration 27: "Looking for" requests (decided by the user, 2026-12-20).
--
-- A request is a post with kind = 'wanted': "Need a scientific calculator, under GH₵ 100".
-- It reuses likes, comments, saves, reports, edits and message requests ("I have this").
--   - Anyone active can post one once their 24h new-account wait is over. Selling
--     (kind = 'offer') still needs a confirmed student ID (Tier 1).
--   - 0 to 2 photos (checked in the app; photos go through the same §10 pipeline).
--   - 3 requests a day, counted apart from the 3 posts for sale.
--   - price_ghs is the budget. sale_state 'sold' means "found": it leaves the list.
--   - Requests have their own section: never in Home's feed or Explore (feed_page and
--     explore_page now keep to kind = 'offer'). wanted_page lists them.

alter table posts
  add column kind text not null default 'offer' check (kind in ('offer', 'wanted'));
create index posts_wanted_idx on posts (created_at desc) where kind = 'wanted' and status = 'published';

-- Same rules as migration 4 for selling; requests need an active account past its wait.
drop policy posts_insert_own on posts;
create policy posts_insert_own on posts
  for insert to authenticated with check (
    author_id = auth.uid() and status = 'published'
    and report_count = 0 and hidden_at is null
    and (
      (kind = 'offer' and private.is_active_seller(auth.uid()))
      or (kind = 'wanted' and private.is_active_user(auth.uid())
          and exists (select 1 from profiles pr where pr.id = auth.uid() and pr.can_send_messages_after <= now()))
    )
  );

-- 3 a day of each kind.
create or replace function enforce_post_limit()
returns trigger language plpgsql as $$
begin
  if (select count(*) from posts
      where author_id = new.author_id and kind = new.kind
        and created_at > now() - interval '24 hours') >= 3 then
    raise exception 'post limit reached (3 per 24h)';
  end if;
  return new;
end;
$$;

-- Migration 24's guard, plus: a post can't switch between selling and asking.
create or replace function guard_post_fields()
returns trigger language plpgsql as $$
begin
  if current_user = 'authenticated' and auth.uid() = old.author_id then
    if new.author_id <> old.author_id then raise exception 'author cannot change'; end if;
    if new.status <> old.status and new.status <> 'removed' then
      raise exception 'status changes require moderation'; end if;
    if new.report_count <> old.report_count or new.hidden_at is distinct from old.hidden_at then
      raise exception 'moderation fields are read-only'; end if;
    -- SECURITY: photos are only set by the upload route, after the §10 scan.
    if new.media is distinct from old.media then raise exception 'photos can''t be changed'; end if;
    if new.created_at <> old.created_at then raise exception 'post date can''t be changed'; end if;
    if new.kind <> old.kind then raise exception 'kind can''t change'; end if;
    new.edited_at := old.edited_at;
    if (new.title, new.body, new.price_ghs, new.category, new.campus_id)
       is distinct from (old.title, old.body, old.price_ghs, old.category, old.campus_id) then
      new.edited_at := now();
    end if;
  end if;
  return new;
end;
$$;

-- Requests still looking, newest first, optionally one campus. SECURITY INVOKER:
-- posts_read applies, so blocked people's requests never show.
create or replace function public.wanted_page(p_campus uuid, p_offset int default 0, p_limit int default 20)
returns table (id uuid, like_count bigint)
language sql stable security invoker set search_path = public as $$
  select p.id, (select count(*) from post_likes l where l.post_id = p.id)
  from posts p
  where p.kind = 'wanted' and p.status = 'published' and p.sale_state <> 'sold'
    and (p_campus is null or p.campus_id = p_campus)
  order by p.created_at desc, p.id desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0);
$$;
revoke all on function public.wanted_page(uuid, int, int) from public, anon;
grant execute on function public.wanted_page(uuid, int, int) to authenticated;

-- Home and Explore: items for sale only. Otherwise the same as migrations 26 and 24.

create or replace function public.feed_page(p_mode text, p_offset int default 0, p_limit int default 20)
returns table (id uuid, like_count bigint)
language plpgsql stable security invoker set search_path = public as $$
#variable_conflict use_column
begin
  if p_mode is null or p_mode not in ('fresh', 'popular', 'near', 'friends') then
    raise exception 'unknown feed mode %', p_mode;
  end if;

  return query
    select p.id,
           (select count(*) from post_likes l where l.post_id = p.id) as like_count
    from posts p
    where p.status = 'published'
      and p.sale_state <> 'sold'
      and p.kind = 'offer'
      and (p_mode <> 'near'
           or p.campus_id = (select pr.campus_id from profiles pr where pr.id = auth.uid()))
      and (p_mode <> 'friends'
           or exists (select 1 from connections c where c.from_user_id = auth.uid() and c.to_user_id = p.author_id))
    order by
      case when p_mode = 'popular' then
        (select count(*) from post_likes l
         where l.post_id = p.id and l.created_at > now() - interval '7 days')
      end desc nulls last,
      p.created_at desc,
      p.id desc
    limit least(greatest(coalesce(p_limit, 20), 1), 50)
    offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

revoke all on function public.feed_page(text, int, int) from public, anon;
grant execute on function public.feed_page(text, int, int) to authenticated;

create or replace function public.explore_page(
  p_query text, p_category text, p_campus uuid, p_offset int default 0, p_limit int default 24
)
returns table (id uuid, like_count bigint)
language plpgsql stable security invoker set search_path = public as $$
#variable_conflict use_column
declare
  words text[];
begin
  -- At most 8 words, each escaped for ILIKE (backslash first, then % and _).
  select coalesce(array_agg(replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_')), '{}')
    into words
    from (select w from regexp_split_to_table(btrim(coalesce(p_query, '')), '\s+') as w
          where w <> '' limit 8) s;

  return query
    select p.id,
           (select count(*) from post_likes l where l.post_id = p.id) as like_count
    from posts p
    left join profiles a on a.id = p.author_id
    where p.status = 'published'
      and p.sale_state <> 'sold'
      and p.kind = 'offer'
      and (p_category is null or p.category = p_category)
      and (p_campus is null or p.campus_id = p_campus)
      and not exists (
        select 1 from unnest(words) as w
        where concat_ws(' ', p.title, p.body, a.display_name) not ilike '%' || w || '%'
      )
    order by p.created_at desc, p.id desc
    limit least(greatest(coalesce(p_limit, 24), 1), 50)
    offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

revoke all on function public.explore_page(text, text, uuid, int, int) from public, anon;
grant execute on function public.explore_page(text, text, uuid, int, int) to authenticated;
