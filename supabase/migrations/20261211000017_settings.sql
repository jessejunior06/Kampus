-- §9 /profile/settings: account deletion with a 30-day grace, the device list,
-- and two-factor enforced by the database for everyone who turns it on.

-- Account deletion ----------------------------------------------------------
-- Deleting hides the account at once (status 'deleted'); signing in within 30 days
-- can restore it to the status it had before. After 30 days a daily job removes it.
alter table profiles
  add column deletion_requested_at timestamptz,
  add column status_before_deletion text
    check (status_before_deletion in ('active', 'suspended', 'banned'));

-- SECURITY: deletion and restore go through the API with the service role only.
-- A user changing these fields, or their own status, directly could restore a
-- suspended account to active. This tightens §7's guard, which allowed self → 'deleted'.
create or replace function private.guard_account_deletion()
returns trigger language plpgsql as $$
begin
  if auth.uid() = old.id then
    if new.status is distinct from old.status
       or new.deletion_requested_at is distinct from old.deletion_requested_at
       or new.status_before_deletion is distinct from old.status_before_deletion then
      raise exception 'account deletion goes through settings';
    end if;
  end if;
  return new;
end;
$$;
create trigger profiles_guard_deletion before update on profiles
  for each row execute function private.guard_account_deletion();

create or replace function private.is_deleted_user(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = uid and status = 'deleted');
$$;

-- A deleting account's posts and comments disappear for everyone else at once.
-- Restrictive: combined with AND on top of the existing read policies.
create policy posts_hide_deleted_authors on posts as restrictive
  for select to authenticated using (author_id = auth.uid() or not private.is_deleted_user(author_id));
create policy comments_hide_deleted_authors on comments as restrictive
  for select to authenticated using (author_id = auth.uid() or not private.is_deleted_user(author_id));

-- Removes accounts 30 days after deletion. Files go to the storage queue first
-- (POST /api/cron/storage removes them). Accounts under a legal hold, and admins
-- with moderation history, are left for a person to handle.
create or replace function private.purge_deleted_accounts()
returns int language plpgsql security definer set search_path = public as $$
declare
  doomed uuid[];
  n int;
begin
  select coalesce(array_agg(p.id), '{}') into doomed from profiles p
  where p.status = 'deleted' and p.deletion_requested_at < now() - interval '30 days'
    and not exists (select 1 from reports r where r.legal_hold and (r.target_id = p.id or r.reporter_id = p.id))
    and not exists (select 1 from moderation_actions m where m.admin_id = p.id);
  if cardinality(doomed) = 0 then return 0; end if;

  insert into storage_deletions (bucket, path)
    select m->>'bucket', m->>'path' from posts po cross join jsonb_array_elements(po.media) m
    where po.author_id = any(doomed) and m->>'bucket' is not null and m->>'path' is not null
  union
    select 'chat-media', media_path from messages where sender_id = any(doomed) and media_path is not null
  union
    select 'verification-docs', document_path from verification_submissions
    where user_id = any(doomed) and document_path is not null
  union
    select 'avatars', avatar_path from profiles where id = any(doomed) and avatar_path is not null
  on conflict (bucket, path) do nothing;

  -- References that don't cascade: keep the other side's records, drop the link.
  update verification_submissions set reviewed_by = null where reviewed_by = any(doomed);
  update reports set handled_by = null where handled_by = any(doomed);
  update moderation_actions set target_user_id = null where target_user_id = any(doomed);
  update audit_log set actor_id = null where actor_id = any(doomed);
  delete from handovers
  where buyer_id = any(doomed) or seller_id = any(doomed) or confirmed_by = any(doomed)
     or post_id in (select id from posts where author_id = any(doomed));

  insert into audit_log (actor_role, action, entity_type, entity_id)
    select 'system', 'account.purged', 'profile', unnest(doomed);
  -- Cascades to profiles and everything that references them.
  delete from auth.users where id = any(doomed);
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Same body as migration 13, plus the purge.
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

  perform private.purge_deleted_accounts();
end;
$$;

-- SECURITY: only pg_cron (the database owner) runs these.
revoke all on function private.purge_deleted_accounts(), private.run_daily_jobs() from public, anon, authenticated;

-- Active sessions (device list) -----------------------------------------------
-- auth.sessions isn't reachable through the API. These return and end only the
-- caller's own sessions, and never the IP address.
create or replace function public.list_my_sessions()
returns table (id uuid, created_at timestamptz, last_active timestamptz, user_agent text, is_current boolean)
language sql stable security definer set search_path = '' as $$
  select s.id, s.created_at,
    coalesce(s.refreshed_at at time zone 'utc', s.updated_at, s.created_at),
    s.user_agent,
    s.id::text = coalesce(auth.jwt()->>'session_id', '')
  from auth.sessions s
  where s.user_id = auth.uid() and (s.not_after is null or s.not_after > now())
  order by 3 desc
  limit 50;
$$;

-- SECURITY: ownership — only the caller's own sessions, and never the current one
-- (that is what Log out is for).
create or replace function public.revoke_my_session(target uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from auth.sessions s
  where s.id = target and s.user_id = auth.uid()
    and s.id::text <> coalesce(auth.jwt()->>'session_id', '');
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

revoke all on function public.list_my_sessions(), public.revoke_my_session(uuid) from public, anon;
grant execute on function public.list_my_sessions(), public.revoke_my_session(uuid) to authenticated;

-- Two-factor, enforced for everyone who turns it on (§9, §10) -------------------
-- Once someone has a verified authenticator, every table refuses their session
-- until it has passed the code check (AAL2). Restrictive, so it's added on top of
-- every existing policy. Tables with no policies stay closed either way.
create or replace function private.aal_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt()->>'aal', 'aal1') = 'aal2'
    or not exists (
      select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'
    );
$$;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and rowsecurity loop
    execute format(
      'create policy %I on public.%I as restrictive for all to authenticated
         using ((select private.aal_ok())) with check ((select private.aal_ok()))',
      t || '_require_mfa', t);
  end loop;
end;
$$;
