-- Kampus: §11 background jobs.
--
--   every 15 min  private.run_frequent_jobs()
--     1. expired chat photos      → queued for deletion, unlinked from the message
--     2. messages over 90 days    → members told 7 days ahead, then purged (legal hold skipped)
--     3. verification documents   → queued for deletion once delete_after passes
--     4. pending message requests → expired after 14 days
--     5. unconfirmed handovers    → removed a day after their code expires
--   daily 09:00 GMT  private.run_daily_jobs()
--     re-verification nag at 365 days (notice + audit log, no tier change),
--     notifications over 90 days purged
--
-- Files: Supabase blocks deleting storage.objects with SQL, so the jobs put
-- paths in storage_deletions and POST /api/cron/storage removes them through
-- the Storage API.

-- ---------------------------------------------------------------------------
-- Deletion queue. RLS on, no policies: only the service role and the jobs.
create table storage_deletions (
  id bigint generated always as identity primary key,
  bucket text not null check (bucket in ('chat-media', 'verification-docs', 'post-media', 'pending-review', 'avatars')),
  path text not null check (char_length(path) between 1 and 500),
  attempts int not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  unique (bucket, path)
);
alter table storage_deletions enable row level security;
revoke all on storage_deletions from anon, authenticated;

-- A photo-only message stays as a row ("Photo expired") once its photo goes.
alter table messages drop constraint messages_not_empty;
alter table messages add constraint messages_not_empty
  check (body is not null or media_path is not null or media_expires_at is not null);

-- ---------------------------------------------------------------------------
-- 1. Chat photos, 24h.
create or replace function private.expire_chat_media()
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with expired as (
    select id, media_path from messages
    where media_path is not null and media_expires_at < now()
    for update
  ), queued as (
    insert into storage_deletions (bucket, path)
    select 'chat-media', media_path from expired
    on conflict (bucket, path) do nothing
  ), cleared as (
    update messages m set media_path = null from expired e where m.id = e.id returning m.id
  ) select count(*) into n from cleared;
  return n;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Messages over 90 days. A legal hold on the message or its sender keeps it.
create or replace function private.is_on_legal_hold(p_message uuid, p_sender uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from reports r
    where r.legal_hold
      and ((r.target_type = 'message' and r.target_id = p_message)
        or (r.target_type = 'user' and r.target_id = p_sender))
  );
$$;

create or replace function private.purge_old_messages()
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  -- Tell every member of a chat with messages due within 7 days; at most weekly.
  insert into notifications (user_id, type, payload)
  select distinct cm.user_id, 'messages_expiring', jsonb_build_object('conversation_id', cm.conversation_id::text)
  from conversation_members cm
  where exists (
      select 1 from messages m
      where m.conversation_id = cm.conversation_id
        and m.created_at < now() - interval '83 days'
        and not private.is_on_legal_hold(m.id, m.sender_id))
    and not exists (
      select 1 from notifications nt
      where nt.user_id = cm.user_id and nt.type = 'messages_expiring'
        and nt.payload->>'conversation_id' = cm.conversation_id::text
        and nt.created_at > now() - interval '7 days');

  -- Purge only where a notice went out at least 7 days ago.
  with doomed as (
    select m.id, m.media_path from messages m
    where m.created_at < now() - interval '90 days'
      and not private.is_on_legal_hold(m.id, m.sender_id)
      and exists (
        select 1 from notifications nt
        where nt.type = 'messages_expiring'
          and nt.payload->>'conversation_id' = m.conversation_id::text
          and nt.created_at <= now() - interval '7 days')
    for update
  ), queued as (
    insert into storage_deletions (bucket, path)
    select 'chat-media', media_path from doomed where media_path is not null
    on conflict (bucket, path) do nothing
  ), deleted as (
    delete from messages m using doomed d where m.id = d.id returning m.id
  ) select count(*) into n from deleted;
  return n;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Verification documents. §3 promises deletion within 24h, so a document
-- nobody reviewed in time is deleted too, and the student is asked to resend.
create or replace function private.expire_verification_docs()
returns int language plpgsql security definer set search_path = public as $$
declare
  n int;
  late_note constant text := 'We couldn''t review it within 24 hours, so we deleted it. Please upload it again.';
begin
  with late as (
    update verification_submissions
    set status = 'rejected', reviewed_at = now(), review_notes = late_note
    where status = 'pending' and delete_after < now()
    returning user_id
  )
  insert into notifications (user_id, type, payload)
  select user_id, 'verification_rejected', jsonb_build_object('notes', late_note) from late;

  with expired as (
    select id, document_path from verification_submissions
    where document_path is not null and delete_after < now()
    for update
  ), queued as (
    insert into storage_deletions (bucket, path)
    select 'verification-docs', document_path from expired
    on conflict (bucket, path) do nothing
  ), cleared as (
    update verification_submissions v set document_path = null from expired e where v.id = e.id returning v.id
  ) select count(*) into n from cleared;
  return n;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4 + 5. Requests after 14 days; handover codes a day after expiry, so a late
-- scan still says "code expired" rather than "not found".
create or replace function private.expire_requests_and_handovers()
returns void language sql security definer set search_path = public as $$
  update message_requests set status = 'expired', responded_at = now()
  where status = 'pending' and created_at < now() - interval '14 days';
  delete from handovers
  where confirmed_at is null and expires_at < now() - interval '1 day';
$$;

create or replace function private.run_frequent_jobs()
returns jsonb language plpgsql security definer set search_path = public as $$
declare media int; msgs int; docs int;
begin
  media := private.expire_chat_media();
  msgs := private.purge_old_messages();
  docs := private.expire_verification_docs();
  perform private.expire_requests_and_handovers();
  return jsonb_build_object('chat_media', media, 'messages', msgs, 'verification_docs', docs);
end;
$$;

-- ---------------------------------------------------------------------------
-- Daily. The nag is logged once per year per student; tiers never drop here.
create or replace function private.run_daily_jobs()
returns void language plpgsql security definer set search_path = public as $$
begin
  with due as (
    select p.id from profiles p
    where p.tier >= 1 and p.status = 'active'
      and (select max(v.reviewed_at) from verification_submissions v
           where v.user_id = p.id and v.status = 'approved') < now() - interval '365 days'
      and not exists (
        select 1 from audit_log a
        where a.entity_id = p.id and a.action = 'verification.reverify_nag'
          and a.created_at > now() - interval '365 days')
  ), logged as (
    insert into audit_log (actor_role, action, entity_type, entity_id)
    select 'system', 'verification.reverify_nag', 'profile', id from due
  )
  insert into notifications (user_id, type) select id, 'reverify_due' from due;

  delete from notifications where created_at < now() - interval '90 days';
end;
$$;

-- SECURITY: only pg_cron (the database owner) runs these.
revoke all on function
  private.expire_chat_media(), private.is_on_legal_hold(uuid, uuid), private.purge_old_messages(),
  private.expire_verification_docs(), private.expire_requests_and_handovers(),
  private.run_frequent_jobs(), private.run_daily_jobs()
from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Schedule with pg_cron where it exists (hosted Supabase); test databases skip it.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('kampus-frequent', '*/15 * * * *', 'select private.run_frequent_jobs()');
    perform cron.schedule('kampus-daily', '0 9 * * *', 'select private.run_daily_jobs()');
  end if;
end;
$$;
