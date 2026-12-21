-- Migration 29: chat basics (decided by the user, 2026-12-21).
--
--   - Emoji reactions: one per person per message, from a fixed six. Either person in the
--     chat can react; written only through react_to_message, which checks membership,
--     blocks and deleted messages. conversation_id is stored so a chat's reactions load
--     in one query.
--   - "Seen": chat_seen gives the other person's last_read_at (set by
--     mark_conversation_read, migration 8). cm_read only shows your own membership row,
--     so this is a narrow SECURITY DEFINER read. Always on.
--   - "typing…" is not stored here: it lives a few seconds in Redis (the app's server).

create table message_reactions (
  message_id uuid not null references messages(id) on delete cascade,
  conversation_id uuid not null references conversations(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  emoji text not null check (emoji in ('👍', '❤️', '😂', '😮', '🙏', '✅')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
create index message_reactions_conv_idx on message_reactions (conversation_id, created_at desc);
alter table message_reactions enable row level security;
revoke insert, update, delete on message_reactions from anon, authenticated;

create policy reactions_read on message_reactions
  for select to authenticated using (private.is_member(conversation_id, auth.uid()));

-- p_emoji null removes your reaction.
create or replace function public.react_to_message(p_message uuid, p_emoji text)
returns void language plpgsql security definer set search_path = public as $$
declare v_conv uuid;
begin
  if p_emoji is not null and p_emoji not in ('👍', '❤️', '😂', '😮', '🙏', '✅') then
    raise exception 'unknown reaction';
  end if;
  -- SECURITY: membership, not blocked, active, and the message still up
  select m.conversation_id into v_conv from messages m
    where m.id = p_message and m.deleted_at is null
      and private.is_member(m.conversation_id, auth.uid())
      and not private.is_blocked_in_conversation(auth.uid(), m.conversation_id);
  if v_conv is null or not private.is_active_user(auth.uid()) then raise exception 'message not found'; end if;

  if p_emoji is null then
    delete from message_reactions where message_id = p_message and user_id = auth.uid();
  else
    insert into message_reactions (message_id, conversation_id, user_id, emoji)
      values (p_message, v_conv, auth.uid(), p_emoji)
      on conflict (message_id, user_id) do update set emoji = excluded.emoji, created_at = now();
  end if;
end;
$$;
revoke all on function public.react_to_message(uuid, text) from public, anon;
grant execute on function public.react_to_message(uuid, text) to authenticated;

-- The other member's last_read_at. Null for non-members and before they've opened the chat.
create or replace function public.chat_seen(p_conversation uuid)
returns timestamptz language sql stable security definer set search_path = public as $$
  select max(cm.last_read_at) from conversation_members cm
  where cm.conversation_id = p_conversation and cm.user_id <> auth.uid()
    and private.is_member(p_conversation, auth.uid());
$$;
revoke all on function public.chat_seen(uuid) from public, anon;
grant execute on function public.chat_seen(uuid) to authenticated;
