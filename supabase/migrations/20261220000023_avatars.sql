-- Migration 23: profile photos (decided by the user, 2026-12-20).
--
-- avatars  public: photos that passed the magic-byte check, EXIF strip and nudity
--          scan in /api/profile/avatar (service role). No storage.objects policies:
--          browsers never upload directly (same as post-media, migration 5).
--
-- avatar_path is set only by that route. People may remove their own photo
-- (set it to null), but can't point it at a file themselves.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

create or replace function private.guard_avatar()
returns trigger language plpgsql set search_path = public as $$
begin
  -- SECURITY: only server code (service role, no auth.uid()) sets a photo.
  if auth.uid() is not null and new.avatar_path is not null
     and (tg_op = 'INSERT' or new.avatar_path is distinct from old.avatar_path) then
    raise exception 'photo changes go through the app';
  end if;
  return new;
end;
$$;

create trigger profiles_avatar_guard before insert or update of avatar_path on profiles
  for each row execute function private.guard_avatar();

-- Lists that show people now carry their photo. Return types change, so drop first.

drop function if exists public.chat_list();
create function public.chat_list()
returns table (
  conversation_id uuid, last_message_at timestamptz, other_id uuid, other_name text,
  post_title text, last_body text, last_sender uuid, unread int, other_avatar text
)
language sql stable security invoker set search_path = public as $$
  select c.id, c.last_message_at, o.user_id, p.display_name, po.title,
         lm.body, lm.sender_id,
         (select count(*) from messages m
           where m.conversation_id = c.id and m.sender_id <> auth.uid()
             and m.created_at > coalesce(me.last_read_at, '-infinity'::timestamptz))::int,
         p.avatar_path
  from conversation_members me
  join conversations c on c.id = me.conversation_id
  left join conversation_members o on o.conversation_id = c.id and o.user_id <> me.user_id
  left join profiles p on p.id = o.user_id
  left join posts po on po.id = c.post_id
  left join lateral (
    select m.body, m.sender_id from messages m
    where m.conversation_id = c.id order by m.created_at desc limit 1
  ) lm on true
  where me.user_id = auth.uid()
    and not private.is_blocked_in_conversation(auth.uid(), c.id)
  order by c.last_message_at desc
  limit 100;
$$;
revoke all on function public.chat_list() from public, anon;
grant execute on function public.chat_list() to authenticated;

drop function if exists public.added_me(int);
create function public.added_me(p_limit int default 50)
returns table (id uuid, username text, display_name text, campus_name text, added_at timestamptz, avatar_path text)
language sql stable security invoker set search_path = public as $$
  select p.id, p.username, p.display_name, ca.name, c.created_at, p.avatar_path
  from connections c
  join profiles p on p.id = c.from_user_id
  left join campuses ca on ca.id = p.campus_id
  where c.to_user_id = auth.uid()
    and p.status = 'active'
    and not private.is_blocked_between(auth.uid(), p.id)
    and not exists (select 1 from connections back where back.from_user_id = auth.uid() and back.to_user_id = p.id)
  order by c.created_at desc, p.id
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;
revoke all on function public.added_me(int) from public, anon;
grant execute on function public.added_me(int) to authenticated;

drop function if exists public.suggest_people(int);
create function public.suggest_people(p_limit int default 20)
returns table (id uuid, username text, display_name text, campus_name text, mutuals int, avatar_path text)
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
    select c.from_user_id as cand, count(*)::int as n
    from connections c
    join my_friends f on f.id = c.to_user_id
    where exists (select 1 from connections r where r.from_user_id = f.id and r.to_user_id = c.from_user_id)
    group by c.from_user_id
  )
  select p.id, p.username, p.display_name, ca.name, coalesce(m.n, 0), p.avatar_path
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
