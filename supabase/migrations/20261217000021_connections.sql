-- Migration 21: adding people (CLAUDE.md §5 "Additions — Part 2", decided by the user on
-- 2026-12-17). Like Snapchat: an add is one-way; when both people have added each other
-- they're friends and can chat without a message request.
--
-- Safety (unchanged for friends): the 24h new-account cooldown and the first-24h link block
-- still apply to every message (guard_message, migration 8). Blocking removes adds both
-- ways. Adds are capped at 50 a day. There are no public friend or follower counts.

create table connections (
  from_user_id uuid not null references profiles(id) on delete cascade,
  to_user_id   uuid not null references profiles(id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (from_user_id, to_user_id),
  check (from_user_id <> to_user_id)
);
create index connections_to_idx on connections (to_user_id, created_at desc);

-- SECURITY: RLS. You see only adds that involve you, and remove only your own.
-- There is no insert policy: adds go through add_person(), which checks blocks,
-- account status and the daily cap.
alter table connections enable row level security;
create policy connections_read on connections
  for select to authenticated using (from_user_id = auth.uid() or to_user_id = auth.uid());
create policy connections_delete_own on connections
  for delete to authenticated using (from_user_id = auth.uid());

-- The chat two people share, if any: one without a post first, then the most recent.
create or replace function private.shared_conversation(a uuid, b uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select c.id from conversations c
  where exists (select 1 from conversation_members m where m.conversation_id = c.id and m.user_id = a)
    and exists (select 1 from conversation_members m where m.conversation_id = c.id and m.user_id = b)
  order by (c.post_id is null) desc, c.last_message_at desc, c.id
  limit 1;
$$;
revoke all on function private.shared_conversation(uuid, uuid) from public, anon;

-- Adds someone. Returns {status: 'added' | 'friends', conversation_id}. When it makes you
-- friends, it opens your chat in the same transaction: the chat you already share, or the
-- one from a pending message request between you (which is accepted), or a new one.
create or replace function public.add_person(p_user uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  req message_requests;
  conv uuid;
  recent int;
begin
  if me is null then raise exception 'sign in first'; end if;
  if p_user = me then raise exception 'can''t add yourself'; end if;
  -- SECURITY: both accounts active, no block either way
  if not private.is_active_user(me) or not private.is_active_user(p_user)
     or private.is_blocked_between(me, p_user) then
    raise exception 'person not available';
  end if;

  -- One pair at a time, so two people adding each other at once open one chat.
  perform pg_advisory_xact_lock(hashtextextended(least(me, p_user)::text || greatest(me, p_user)::text, 0));

  if not exists (select 1 from connections where from_user_id = me and to_user_id = p_user) then
    -- SECURITY: rate limit (CLAUDE.md §5: adds are rate-limited), also in the app
    select count(*) into recent from connections
      where from_user_id = me and created_at > now() - interval '24 hours';
    if recent >= 50 then raise exception 'add limit reached (50 per day)'; end if;
    insert into connections (from_user_id, to_user_id) values (me, p_user);
  end if;

  if not exists (select 1 from connections where from_user_id = p_user and to_user_id = me) then
    return jsonb_build_object('status', 'added', 'conversation_id', null);
  end if;

  conv := private.shared_conversation(me, p_user);
  select * into req from message_requests
    where status = 'pending'
      and ((from_user_id = me and to_user_id = p_user) or (from_user_id = p_user and to_user_id = me))
    order by created_at desc limit 1;
  if conv is null then
    insert into conversations (post_id) values (req.post_id) returning id into conv;
    insert into conversation_members (conversation_id, user_id) values (conv, me), (conv, p_user);
  end if;
  -- Friends don't need requests: any pending between them are accepted.
  update message_requests set status = 'accepted', responded_at = now()
    where status = 'pending'
      and ((from_user_id = me and to_user_id = p_user) or (from_user_id = p_user and to_user_id = me));
  return jsonb_build_object('status', 'friends', 'conversation_id', conv);
end;
$$;
revoke all on function public.add_person(uuid) from public, anon;
grant execute on function public.add_person(uuid) to authenticated;

-- Where you stand with someone. SECURITY INVOKER: RLS decides every row, so the chat is
-- only returned if you're in it and it isn't hidden by a block.
create or replace function public.connection_state(p_user uuid)
returns table (i_added boolean, they_added boolean, conversation_id uuid)
language sql stable security invoker set search_path = public as $$
  with s as (
    select exists (select 1 from connections where from_user_id = auth.uid() and to_user_id = p_user) as i_added,
           exists (select 1 from connections where from_user_id = p_user and to_user_id = auth.uid()) as they_added
  )
  select s.i_added, s.they_added,
         case when s.i_added and s.they_added then (
           select c.id from conversations c
           where exists (select 1 from conversation_members m where m.conversation_id = c.id and m.user_id = auth.uid())
             and exists (select 1 from conversation_members m where m.conversation_id = c.id and m.user_id = p_user)
           order by (c.post_id is null) desc, c.last_message_at desc, c.id
           limit 1
         ) end
  from s;
$$;
revoke all on function public.connection_state(uuid) from public, anon;
grant execute on function public.connection_state(uuid) to authenticated;

-- People who added you and you haven't added back, newest first (Chats, "Added you").
-- SECURITY INVOKER: active accounts only, nobody blocked either way.
create or replace function public.added_me(p_limit int default 50)
returns table (id uuid, username text, display_name text, campus_name text, added_at timestamptz)
language sql stable security invoker set search_path = public as $$
  select p.id, p.username, p.display_name, ca.name, c.created_at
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

-- Blocks (migration 9), plus: a block removes adds both ways. Unblocking doesn't bring them back.
create or replace function private.after_block()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update message_requests set status = 'declined', responded_at = now()
  where status = 'pending'
    and ((from_user_id = new.blocker_id and to_user_id = new.blocked_id)
      or (from_user_id = new.blocked_id and to_user_id = new.blocker_id));
  delete from connections
  where (from_user_id = new.blocker_id and to_user_id = new.blocked_id)
     or (from_user_id = new.blocked_id and to_user_id = new.blocker_id);
  return null;
end;
$$;
revoke all on function private.after_block() from public;
