-- Migration 10: /explore search (§9 /explore, §12 week 2).
--
-- SECURITY INVOKER on purpose, like feed_page: it runs as the signed-in user,
-- so posts_read (published + not blocked either way) still applies. It returns
-- ids in result order; the app loads the cards through the normal RLS'd tables.
--
-- Search: every word of p_query must appear somewhere in the title, the
-- description or the seller's display name (case-insensitive). % and _ in the
-- query are matched literally. Results are newest first.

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
