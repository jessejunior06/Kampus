-- Kampus: home feed query (§9 "/" — Fresh | Popular | Near me, 20 per page).
--
-- SECURITY INVOKER on purpose: it runs as the signed-in user, so the posts_read
-- policy (published + not blocked either way) still applies. It returns ids in
-- feed order; the app then loads the cards through the normal RLS'd tables.
--
--   fresh    newest first
--   popular  most likes received in the last 7 days, ties broken by newest
--   near     the viewer's campus, newest first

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
