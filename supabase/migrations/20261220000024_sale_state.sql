-- Migration 24: Sold / Reserved and editing posts (decided by the user, 2026-12-20).
--
-- sale_state is the seller's own label: available, reserved or sold. It is separate
-- from status, which is moderation (published / hidden / removed) and stays read-only
-- for authors. Sold posts leave Home and Explore but still open by link, on the
-- seller's profile and in saved lists. Reserved posts stay everywhere.
--
-- Editing: authors could already update a post's text through posts_update_own. This
-- also stops them swapping photos (media only changes through the scanned upload
-- route) or changing created_at to jump back to the top of Fresh. edited_at is set
-- by the database when the title, description, price, category or campus changes.

alter table posts
  add column sale_state text not null default 'available'
    check (sale_state in ('available', 'reserved', 'sold')),
  add column edited_at timestamptz;

create or replace function guard_post_fields()
returns trigger language plpgsql as $$
begin
  -- Only direct edits by the author are restricted; moderation (service role)
  -- and the report trigger (security definer) run as a different role.
  if current_user = 'authenticated' and auth.uid() = old.author_id then
    if new.author_id <> old.author_id then raise exception 'author cannot change'; end if;
    if new.status <> old.status and new.status <> 'removed' then
      raise exception 'status changes require moderation'; end if;
    if new.report_count <> old.report_count or new.hidden_at is distinct from old.hidden_at then
      raise exception 'moderation fields are read-only'; end if;
    -- SECURITY: photos are only set by the upload route, after the §10 scan.
    if new.media is distinct from old.media then raise exception 'photos can''t be changed'; end if;
    if new.created_at <> old.created_at then raise exception 'post date can''t be changed'; end if;
    new.edited_at := old.edited_at;
    if (new.title, new.body, new.price_ghs, new.category, new.campus_id)
       is distinct from (old.title, old.body, old.price_ghs, old.category, old.campus_id) then
      new.edited_at := now();
    end if;
  end if;
  return new;
end;
$$;

-- Home and Explore leave out sold posts. Same queries as migrations 6 and 10 otherwise.

create or replace function public.feed_page(p_mode text, p_offset int default 0, p_limit int default 20)
returns table (id uuid, like_count bigint)
language plpgsql stable security invoker set search_path = public as $$
#variable_conflict use_column
begin
  if p_mode is null or p_mode not in ('fresh', 'popular', 'near') then
    raise exception 'unknown feed mode %', p_mode;
  end if;

  return query
    select p.id,
           (select count(*) from post_likes l where l.post_id = p.id) as like_count
    from posts p
    where p.status = 'published'
      and p.sale_state <> 'sold'
      and (p_mode <> 'near'
           or p.campus_id = (select pr.campus_id from profiles pr where pr.id = auth.uid()))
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
