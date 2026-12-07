-- Migration 9: block + report (§12 week 1, task 10).
-- Builds on migration 4 (blocks hide posts/comments and stop messages;
-- reports auto-hide at 3 reporters or on nudity).

-- ---------------------------------------------------------------------------
-- Reports

-- One report per person per thing. Appeals (target = the reporter, written by
-- the server) are left out so a suspended user can appeal again.
create unique index reports_once_idx on reports (reporter_id, target_type, target_id)
  where reporter_id is not null and target_id <> reporter_id;

alter table reports add constraint reports_details_length
  check (details is null or char_length(details) <= 4000);

-- What the admin sees later, captured when the report is filed. Null means the
-- reporter can't report this target: it doesn't exist, it's their own, or
-- (for messages) they aren't in that chat.
create or replace function private.report_snapshot(uid uuid, kind text, target uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare snap jsonb;
begin
  if kind = 'post' then
    select jsonb_build_object('author_id', p.author_id, 'title', p.title, 'body', p.body, 'media', p.media)
      into snap from posts p
      where p.id = target and p.author_id <> uid and p.status = 'published';
  elsif kind = 'comment' then
    select jsonb_build_object('author_id', c.author_id, 'post_id', c.post_id, 'body', c.body)
      into snap from comments c
      where c.id = target and c.author_id <> uid and c.status = 'published';
  elsif kind = 'message' then
    select jsonb_build_object('sender_id', m.sender_id, 'conversation_id', m.conversation_id,
                              'body', m.body, 'sent_at', m.created_at)
      into snap from messages m
      where m.id = target and m.sender_id <> uid and m.deleted_at is null
        and private.is_member(m.conversation_id, uid);
  elsif kind = 'user' then
    -- Only messages the reported person sent to the reporter, newest 20.
    select jsonb_build_object('display_name', p.display_name, 'recent_messages', coalesce((
        select jsonb_agg(jsonb_build_object('id', r.id, 'body', r.body, 'sent_at', r.created_at)
                         order by r.created_at)
        from (select m.id, m.body, m.created_at from messages m
              where m.sender_id = target and m.deleted_at is null
                and private.is_member(m.conversation_id, uid)
              order by m.created_at desc limit 20) r
      ), '[]'::jsonb))
      into snap from profiles p
      where p.id = target and p.id <> uid and p.status <> 'deleted';
  end if;
  return snap;
end;
$$;
revoke all on function private.report_snapshot(uuid, text, uuid) from public, anon;
grant execute on function private.report_snapshot(uuid, text, uuid) to authenticated;

-- Direct user inserts only; the service role (appeals, fingerprint flags) skips this.
create or replace function private.guard_report()
returns trigger language plpgsql as $$
declare snap jsonb;
begin
  if current_user <> 'authenticated' then return new; end if;
  if new.details is not null and char_length(new.details) > 500 then
    raise exception 'report details too long';
  end if;
  snap := private.report_snapshot(new.reporter_id, new.target_type, new.target_id);
  if snap is null then raise exception 'report target not available'; end if;
  -- §10: 10 report submits per user per day (also limited in the API).
  if (select count(*) from reports
      where reporter_id = new.reporter_id and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'report limit reached (10 per day)';
  end if;
  new.evidence := snap;
  return new;
end;
$$;
revoke all on function private.guard_report() from public;
create trigger reports_guard before insert on reports
  for each row execute function private.guard_report();

-- ---------------------------------------------------------------------------
-- Blocks: "You won't see each other's posts or messages." (§8 voice)

-- Pending requests either way are declined, so neither inbox shows them.
create or replace function private.after_block()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update message_requests set status = 'declined', responded_at = now()
  where status = 'pending'
    and ((from_user_id = new.blocker_id and to_user_id = new.blocked_id)
      or (from_user_id = new.blocked_id and to_user_id = new.blocker_id));
  return null;
end;
$$;
revoke all on function private.after_block() from public;
create trigger blocks_after after insert on blocks
  for each row execute function private.after_block();

-- A chat between people who blocked each other is hidden for both, and comes
-- back if the block is removed.
drop policy conv_read on conversations;
create policy conv_read on conversations
  for select to authenticated using (
    private.is_member(id, auth.uid())
    and not private.is_blocked_in_conversation(auth.uid(), id)
  );

drop policy msg_read on messages;
create policy msg_read on messages
  for select to authenticated using (
    private.is_member(conversation_id, auth.uid())
    and not private.is_blocked_in_conversation(auth.uid(), conversation_id)
  );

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
    and not private.is_blocked_in_conversation(auth.uid(), c.id)
  order by c.last_message_at desc
  limit 100;
$$;
revoke all on function chat_list() from public, anon;
grant execute on function chat_list() to authenticated;
