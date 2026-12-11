-- Kampus migration 19: chat photos (§9 /chats/[id] "image attach (24h auto-delete)")
-- and replies to one message (asked for by the user on 2026-12-11, not in the spec).
--
--   1. chat-media is a private bucket (§10 Storage). Browsers never upload to it:
--      /api/chats/[id]/photos checks, strips and scans first, then uploads with the
--      service role to <conversation>/<sender>/<uuid>.jpg.
--   2. Senders may now set media_path, but only to a file in their own folder of
--      this conversation, so nobody can point a message at someone else's photo.
--   3. The expiry is always 24 hours from sending: the sender can't keep a photo longer.
--      Migration 13's expire_chat_media() deletes it after that.
--   4. reply_to_id must be a message in the same conversation. If the original is
--      deleted (90-day purge, account deletion) the reply stays and loses its quote.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-media', 'chat-media', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

alter table messages add column reply_to_id uuid references messages(id) on delete set null;
create index messages_reply_idx on messages (reply_to_id) where reply_to_id is not null;

-- 2. Migration 8's policy, with the media rule changed.
drop policy msg_insert on messages;
create policy msg_insert on messages
  for insert to authenticated with check (
    sender_id = auth.uid()
    and deleted_at is null
    and (media_path is null
      or media_path ~ ('^' || conversation_id::text || '/' || auth.uid()::text || '/[0-9a-f-]{36}\.jpg$'))
    and private.is_active_user(auth.uid())
    and private.is_member(conversation_id, auth.uid())
    and not private.is_blocked_in_conversation(auth.uid(), conversation_id)
  );

-- 3 and 4. Runs as the table owner so it can see the original in any conversation.
create or replace function private.prepare_message()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- A signed-in sender (the service role and cron have no auth.uid()).
  if auth.uid() is not null then
    new.media_expires_at := case when new.media_path is null then null else now() + interval '24 hours' end;
  end if;
  if new.reply_to_id is not null and not exists (
    select 1 from messages m where m.id = new.reply_to_id and m.conversation_id = new.conversation_id
  ) then
    raise exception 'reply is not in this chat';
  end if;
  return new;
end;
$$;
revoke all on function private.prepare_message() from public;
create trigger messages_prepare before insert on messages
  for each row execute function private.prepare_message();
