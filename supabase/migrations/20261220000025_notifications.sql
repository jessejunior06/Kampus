-- Migration 25: the notifications screen (decided by the user, 2026-12-20).
--
-- The notifications table (§5) already holds system notices: moderation warnings,
-- ID review results, chats about to expire and re-verification reminders. This adds
-- people's actions, written by triggers so they can't be skipped or faked:
--
--   post_liked          someone liked your post (one unread row per post, counting likes)
--   post_commented      someone commented on your post
--   added_you / friends someone added you / added you back
--   request_accepted    your message request was accepted
--   handover_confirmed  the seller confirmed your handover
--
-- New messages and requests aren't here: Chats already counts them.
-- People never write notifications themselves (no insert policy, §6).

create or replace function private.notify(p_user uuid, p_actor uuid, p_type text, p_payload jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null or p_user = p_actor then return; end if;
  -- SECURITY: no notifications between people who blocked each other, or to closed accounts
  if p_actor is not null and private.is_blocked_between(p_user, p_actor) then return; end if;
  if not private.is_active_user(p_user) then return; end if;
  insert into notifications (user_id, type, payload)
    values (p_user, p_type, p_payload || jsonb_build_object('actor_id', p_actor));
end;
$$;
revoke all on function private.notify(uuid, uuid, text, jsonb) from public, anon, authenticated;

-- Likes: one unread row per post. More likes update it rather than piling up.
create or replace function private.notify_like()
returns trigger language plpgsql security definer set search_path = public as $$
declare author uuid; existing uuid;
begin
  select p.author_id into author from posts p where p.id = new.post_id;
  if author is null or author = new.user_id or private.is_blocked_between(author, new.user_id) then return new; end if;
  select n.id into existing from notifications n
    where n.user_id = author and n.type = 'post_liked' and n.read_at is null
      and n.payload->>'post_id' = new.post_id::text
    limit 1 for update;
  if existing is not null then
    update notifications
      set payload = payload || jsonb_build_object('actor_id', new.user_id, 'count', coalesce((payload->>'count')::int, 1) + 1),
          created_at = now()
      where id = existing;
  else
    perform private.notify(author, new.user_id, 'post_liked', jsonb_build_object('post_id', new.post_id, 'count', 1));
  end if;
  return new;
end;
$$;
create trigger post_likes_notify after insert on post_likes
  for each row execute function private.notify_like();

create or replace function private.notify_comment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'published' then
    perform private.notify((select p.author_id from posts p where p.id = new.post_id), new.author_id,
      'post_commented', jsonb_build_object('post_id', new.post_id, 'comment_id', new.id));
  end if;
  return new;
end;
$$;
create trigger comments_notify after insert on comments
  for each row execute function private.notify_comment();

-- Adds: "added you", or "friends" when it's an add back. Once a day per person, so
-- removing and adding again doesn't repeat it.
create or replace function private.notify_connection()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from notifications n
             where n.user_id = new.to_user_id and n.type in ('added_you', 'friends')
               and n.payload->>'actor_id' = new.from_user_id::text
               and n.created_at > now() - interval '24 hours') then
    return new;
  end if;
  perform private.notify(new.to_user_id, new.from_user_id,
    case when exists (select 1 from connections c where c.from_user_id = new.to_user_id and c.to_user_id = new.from_user_id)
         then 'friends' else 'added_you' end,
    '{}'::jsonb);
  return new;
end;
$$;
create trigger connections_notify after insert on connections
  for each row execute function private.notify_connection();

-- Accepted requests. Skipped when the two are friends: add_person accepts their
-- requests itself, and they already got "friends".
create or replace function private.notify_request_accepted()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'accepted' and old.status = 'pending'
     and not (exists (select 1 from connections c where c.from_user_id = new.from_user_id and c.to_user_id = new.to_user_id)
          and exists (select 1 from connections c where c.from_user_id = new.to_user_id and c.to_user_id = new.from_user_id)) then
    perform private.notify(new.from_user_id, new.to_user_id, 'request_accepted',
      jsonb_build_object('post_id', new.post_id,
                         'conversation_id', private.shared_conversation(new.from_user_id, new.to_user_id)));
  end if;
  return new;
end;
$$;
create trigger message_requests_notify after update of status on message_requests
  for each row execute function private.notify_request_accepted();

create or replace function private.notify_handover()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.confirmed_at is null and new.confirmed_at is not null then
    perform private.notify(new.buyer_id, new.seller_id, 'handover_confirmed',
      jsonb_build_object('post_id', new.post_id, 'handover_id', new.id));
  end if;
  return new;
end;
$$;
create trigger handovers_notify after update of confirmed_at on handovers
  for each row execute function private.notify_handover();

-- Reading. SECURITY INVOKER: notif_read_own, profiles_read and posts_read all apply.
-- Rows from people since blocked (either way) or no longer active are left out.
create or replace function public.notification_list(p_limit int default 50)
returns table (
  id uuid, type text, payload jsonb, read_at timestamptz, created_at timestamptz,
  actor_name text, actor_username text, actor_avatar text, post_title text
)
language sql stable security invoker set search_path = public as $$
  select n.id, n.type, n.payload, n.read_at, n.created_at,
         a.display_name, a.username, a.avatar_path, p.title
  from notifications n
  left join profiles a on a.id = (n.payload->>'actor_id')::uuid
  left join posts p on p.id = (n.payload->>'post_id')::uuid
  where n.user_id = auth.uid()
    and (n.payload->>'actor_id' is null
         or (a.status = 'active' and not private.is_blocked_between(auth.uid(), a.id)))
  order by n.created_at desc, n.id
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;
revoke all on function public.notification_list(int) from public, anon;
grant execute on function public.notification_list(int) to authenticated;

create or replace function public.notification_unread_count()
returns int language sql stable security invoker set search_path = public as $$
  select count(*)::int from public.notification_list(100) where read_at is null;
$$;
revoke all on function public.notification_unread_count() from public, anon;
grant execute on function public.notification_unread_count() to authenticated;

create or replace function public.mark_notifications_read()
returns void language sql security invoker set search_path = public as $$
  update notifications set read_at = now() where user_id = auth.uid() and read_at is null;
$$;
revoke all on function public.mark_notifications_read() from public, anon;
grant execute on function public.mark_notifications_read() to authenticated;
