-- Migration 22: people you may know, on Add friends (CLAUDE.md §5 Part 2, decided by the
-- user on 2026-12-17). Suggests people with 3+ mutual friends (most first), then people
-- on your campus (newest accounts first).
--
-- A friend is someone you've added who added you back. A mutual friend is a friend of
-- yours who is also their friend.
--
-- SECURITY DEFINER because counting mutuals reads other people's adds, which RLS hides.
-- It returns only public profile fields and a count, never who anyone's friends are.
-- Active accounts only, never yourself, never anyone blocked either way, and never anyone
-- already added either way (those are in "Added you" or already yours).

create or replace function public.suggest_people(p_limit int default 20)
returns table (id uuid, username text, display_name text, campus_name text, mutuals int)
language sql stable security definer set search_path = public as $$
  with me as (
    select p.id, p.campus_id from profiles p where p.id = auth.uid() and p.status = 'active'
  ),
  my_friends as (
    select c.to_user_id as id
    from connections c, me
    where c.from_user_id = me.id
      and exists (select 1 from connections r where r.from_user_id = c.to_user_id and r.to_user_id = me.id)
  ),
  mutual as (
    -- cand is a friend of f: cand added f and f added cand back.
    select c.from_user_id as cand, count(*)::int as n
    from connections c
    join my_friends f on f.id = c.to_user_id
    where exists (select 1 from connections r where r.from_user_id = f.id and r.to_user_id = c.from_user_id)
    group by c.from_user_id
  )
  select p.id, p.username, p.display_name, ca.name, coalesce(m.n, 0)
  from me
  join profiles p on p.id <> me.id
  left join mutual m on m.cand = p.id
  left join campuses ca on ca.id = p.campus_id
  where p.status = 'active'
    and (coalesce(m.n, 0) >= 3 or (me.campus_id is not null and p.campus_id = me.campus_id))
    and not private.is_blocked_between(me.id, p.id)
    and not exists (select 1 from connections x
                    where (x.from_user_id = me.id and x.to_user_id = p.id)
                       or (x.from_user_id = p.id and x.to_user_id = me.id))
  order by (coalesce(m.n, 0) >= 3) desc, coalesce(m.n, 0) desc, p.created_at desc, p.id
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;
revoke all on function public.suggest_people(int) from public, anon;
grant execute on function public.suggest_people(int) to authenticated;
