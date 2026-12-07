-- Kampus: message requests, conversations and messages (§12 Week 1 task 9).
-- Rules not in the spec, approved by the user on 2026-12-05:
--   messages are 1–1000 characters (text only — chat photos come in a later
--   task), and §10's limits (20 requests a day, 100 messages an hour) are
--   enforced here as well as in the app, the same way comments are.
--
-- Also closes gaps in the §6/§7 SQL:
--   * a request must be about a post you can see, sent to that post's author,
--     from an active account; its note follows §10's first-24h link block
--   * the recipient can only decline directly — accepting goes through
--     accept_message_request(), which now refuses blocked or inactive people
--   * the §7 cooldown also applies to sending messages (§9 /chats/[id] banner)
--   * members can see who else is in their conversation (needed for the chat
--     list), read state changes only through mark_conversation_read()
--   * users can't set media_path themselves (no pointing at other files)

-- ---------------------------------------------------------------------------
-- Helpers
create or replace function private.is_member(conv uuid, uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from conversation_members where conversation_id = conv and user_id = uid);
$$;
revoke all on function private.is_member(uuid, uuid) from public, anon;
grant execute on function private.is_member(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Requests
alter table message_requests add constraint mr_context_length
  check (context_label is null or char_length(context_label) <= 200);

-- The posts subquery runs with the caller's RLS: published, not blocked either way.
drop policy mr_insert_own on message_requests;
create policy mr_insert_own on message_requests
  for insert to authenticated with check (
    from_user_id = auth.uid() and status = 'pending' and responded_at is null
    and from_user_id <> to_user_id
    and private.is_active_user(auth.uid())
    and not private.is_blocked_between(from_user_id, to_user_id)
    and exists (
      select 1 from posts p
      where p.id = message_requests.post_id and p.status = 'published' and p.author_id = message_requests.to_user_id
    )
  );

create or replace function private.guard_message_request()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  joined timestamptz;
  recent int;
begin
  select created_at into joined from profiles where id = new.from_user_id;
  if joined > now() - interval '24 hours' and private.has_contact_link(new.context_label) then
    raise exception 'links and phone numbers are blocked for new accounts';
  end if;
  select count(*) into recent from message_requests
    where from_user_id = new.from_user_id and created_at > now() - interval '24 hours';
  if recent >= 20 then
    raise exception 'request limit reached (20 per day)';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_message_request() from public;
create trigger mr_guard before insert on message_requests
  for each row execute function private.guard_message_request();

-- Direct updates by the recipient: pending → declined, nothing else.
create or replace function private.guard_request_update()
returns trigger language plpgsql as $$
begin
  if current_user = 'authenticated' then
    if new.status = 'accepted' then
      raise exception 'requests are accepted through accept_message_request()';
    end if;
    if old.status <> 'pending' or new.status <> 'declined'
       or new.from_user_id <> old.from_user_id or new.to_user_id <> old.to_user_id
       or new.post_id is distinct from old.post_id
       or new.context_label is distinct from old.context_label
       or new.created_at <> old.created_at then
      raise exception 'a pending request can only be declined';
    end if;
    new.responded_at := now();
  end if;
  return new;
end;
$$;
create trigger mr_update_guard before update on message_requests
  for each row execute function private.guard_request_update();

-- §7's function, plus: both people active and not blocked either way.
create or replace function accept_message_request(request_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare req message_requests; conv_id uuid;
begin
  select * into req from message_requests where id = request_id for update;
  if req.id is null then raise exception 'request not found'; end if;
  if req.to_user_id <> auth.uid() then raise exception 'not authorized'; end if;
  if req.status <> 'pending' then raise exception 'already handled'; end if;
  if not private.is_active_user(req.from_user_id) or not private.is_active_user(req.to_user_id)
     or private.is_blocked_between(req.from_user_id, req.to_user_id) then
    raise exception 'request not available';
  end if;
  insert into conversations (post_id) values (req.post_id) returning id into conv_id;
  insert into conversation_members (conversation_id, user_id)
    values (conv_id, req.from_user_id), (conv_id, req.to_user_id);
  update message_requests set status = 'accepted', responded_at = now() where id = request_id;
  return conv_id;
end;
$$;
revoke all on function accept_message_request(uuid) from public, anon;
grant execute on function accept_message_request(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Conversations
drop policy cm_read on conversation_members;
create policy cm_read on conversation_members
  for select to authenticated using (private.is_member(conversation_id, auth.uid()));

create or replace function mark_conversation_read(p_conversation_id uuid)
returns void language sql security definer set search_path = public as $$
  update conversation_members set last_read_at = now()
  where conversation_id = p_conversation_id and user_id = auth.uid();
$$;
revoke all on function mark_conversation_read(uuid) from public, anon;
grant execute on function mark_conversation_read(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Messages
alter table messages add constraint messages_body_length
  check (body is null or (char_length(btrim(body)) >= 1 and char_length(body) <= 1000));
alter table messages add constraint messages_not_empty
  check (body is not null or media_path is not null);

drop policy msg_insert on messages;
create policy msg_insert on messages
  for insert to authenticated with check (
    sender_id = auth.uid()
    and media_path is null and media_expires_at is null and deleted_at is null
    and private.is_active_user(auth.uid())
    and private.is_member(conversation_id, auth.uid())
    and not private.is_blocked_in_conversation(auth.uid(), conversation_id)
  );

create or replace function private.guard_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  me profiles;
  recent int;
begin
  select * into me from profiles where id = new.sender_id;
  if me.can_send_messages_after > now() then
    raise exception 'account cooldown active until %', me.can_send_messages_after;
  end if;
  if me.created_at > now() - interval '24 hours' and private.has_contact_link(new.body) then
    raise exception 'links and phone numbers are blocked for new accounts';
  end if;
  select count(*) into recent from messages
    where sender_id = new.sender_id and created_at > now() - interval '1 hour';
  if recent >= 100 then
    raise exception 'message limit reached (100 per hour)';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_message() from public;
create trigger messages_guard before insert on messages
  for each row execute function private.guard_message();

create or replace function private.touch_conversation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update conversations set last_message_at = new.created_at where id = new.conversation_id;
  return null;
end;
$$;
revoke all on function private.touch_conversation() from public;
create trigger messages_touch after insert on messages
  for each row execute function private.touch_conversation();

-- ---------------------------------------------------------------------------
-- Chat list: one row per conversation, newest activity first. SECURITY
-- INVOKER, so RLS decides every row (hidden posts show no title).
create or replace function chat_list()
returns table (
  conversation_id uuid, last_message_at timestamptz, other_id uuid, other_name text,
  post_title text, last_body text, last_sender uuid, unread int
)
language sql stable security invoker set search_path = public as $$
  select c.id, c.last_message_at, o.user_id, p.display_name, po.title,
         lm.body, lm.sender_id,
         (select count(*) from messages m
           where m.conversation_id = c.id and m.sender_id <> auth.uid()
             and m.created_at > coalesce(me.last_read_at, '-infinity'::timestamptz))::int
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
  order by c.last_message_at desc
  limit 100;
$$;
revoke all on function chat_list() from public, anon;
grant execute on function chat_list() to authenticated;
