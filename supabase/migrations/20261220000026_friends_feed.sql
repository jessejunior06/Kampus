-- Migration 26: the Friends tab on Home (decided by the user, 2026-12-20).
--
-- feed_page gains a 'friends' mode: posts from people you've added (friends, and people
-- you added who haven't added you back yet), newest first. Someone adding you doesn't
-- put their posts here. connections RLS only shows your own adds, and posts_read still
-- hides blocked people's posts, because this stays SECURITY INVOKER.
-- Otherwise the same query as migration 24.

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
