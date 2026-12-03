-- Kampus: closes five holes in the §6/§7 SQL that would fail the §14 tests.
-- Approved by the user on 2026-12-03. §6/§7 migrations stay verbatim; this
-- migration drops and recreates only the policies it needs to tighten.
--
--   1. Posting needs Tier 1 + active account; authors can't undo moderation
--   2. Handovers are confirmed only through confirm_handover() with the token
--   3. Blocks hide posts/comments and stop requests/messages, both ways
--   4. Reports auto-hide content (3 distinct reporters, or 1 nudity report)
--   5. Logged-out (anon) visitors can't call RPCs

-- Helpers live in a schema the Supabase API does not expose, so users can't
-- call them as RPCs (e.g. to probe who blocked them). SECURITY DEFINER lets
-- policies see rows that RLS would hide from the caller (other people's
-- blocks, conversation members, the author of an invisible post).
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.is_blocked_between(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

create or replace function private.post_author(p_post_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select author_id from posts where id = p_post_id;
$$;

create or replace function private.is_active_seller(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = uid and tier >= 1 and status = 'active');
$$;

create or replace function private.is_blocked_in_conversation(uid uuid, conv uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from conversation_members cm
    where cm.conversation_id = conv and cm.user_id <> uid
      and private.is_blocked_between(uid, cm.user_id)
  );
$$;

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

-- ---------------------------------------------------------------------------
-- 1. Posting: Tier 1 + active. Authors can edit content, not moderation state.
drop policy posts_insert_own on posts;
create policy posts_insert_own on posts
  for insert to authenticated with check (
    author_id = auth.uid() and status = 'published'
    and report_count = 0 and hidden_at is null
    and private.is_active_seller(auth.uid())
  );

create or replace function guard_post_fields()
returns trigger language plpgsql as $$
begin
  -- Only direct edits by the author are restricted; moderation (service role)
  -- and the report trigger (security definer) run as a different role.
  if current_user = 'authenticated' and auth.uid() = old.author_id then
    if new.author_id <> old.author_id then raise exception 'author cannot change'; end if;
    if new.status <> old.status and new.status <> 'removed' then
      raise exception 'status changes require moderation'; end if;
    if new.report_count <> old.report_count or new.hidden_at is distinct from old.hidden_at then
      raise exception 'moderation fields are read-only'; end if;
  end if;
  return new;
end;
$$;
create trigger posts_guard before update on posts
  for each row execute function guard_post_fields();

-- ---------------------------------------------------------------------------
-- 2. Handovers: no direct confirm; buyer inserts only a fresh, honest row.
drop policy handovers_confirm_seller on handovers;
drop policy handovers_insert_buyer on handovers;
create policy handovers_insert_buyer on handovers
  for insert to authenticated with check (
    buyer_id = auth.uid()
    and buyer_id <> seller_id
    and seller_id = private.post_author(post_id)
    and confirmed_at is null and confirmed_by is null
    and expires_at > now() and expires_at <= now() + interval '15 minutes'
    and not private.is_blocked_between(buyer_id, seller_id)
  );

-- Seller scans the buyer's QR: token checked against the SHA-256 at rest,
-- 15-min expiry, single-use (§10). Never logs the raw token.
create or replace function confirm_handover(p_handover_id uuid, p_token text)
returns timestamptz language plpgsql security definer
set search_path = public, extensions as $$
declare h handovers;
begin
  select * into h from handovers where id = p_handover_id for update;
  if h.id is null then raise exception 'handover not found'; end if;
  if h.seller_id <> auth.uid() then raise exception 'not authorized'; end if;
  if h.confirmed_at is not null then raise exception 'already confirmed'; end if;
  if h.expires_at <= now() then raise exception 'code expired'; end if;
  if h.token_hash <> encode(digest(p_token, 'sha256'), 'hex') then
    raise exception 'invalid code'; end if;
  update handovers set confirmed_at = now(), confirmed_by = auth.uid()
    where id = p_handover_id;
  return now();
end;
$$;
revoke all on function confirm_handover(uuid, text) from public, anon;
grant execute on function confirm_handover(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Blocks, both directions.
drop policy posts_read on posts;
create policy posts_read on posts
  for select to authenticated using (
    author_id = auth.uid()
    or (status = 'published' and not private.is_blocked_between(auth.uid(), author_id))
  );

drop policy comments_read on comments;
create policy comments_read on comments
  for select to authenticated using (
    author_id = auth.uid()
    or (status = 'published' and not private.is_blocked_between(auth.uid(), author_id))
  );

drop policy comments_insert_own on comments;
create policy comments_insert_own on comments
  for insert to authenticated with check (
    author_id = auth.uid() and status = 'published' and report_count = 0
    and not private.is_blocked_between(auth.uid(), private.post_author(post_id))
  );

drop policy mr_insert_own on message_requests;
create policy mr_insert_own on message_requests
  for insert to authenticated with check (
    from_user_id = auth.uid() and status = 'pending'
    and from_user_id <> to_user_id
    and not private.is_blocked_between(from_user_id, to_user_id)
  );

drop policy msg_insert on messages;
create policy msg_insert on messages
  for insert to authenticated with check (
    sender_id = auth.uid()
    and exists (
      select 1 from conversation_members cm
      where cm.conversation_id = messages.conversation_id and cm.user_id = auth.uid()
    )
    and not private.is_blocked_in_conversation(auth.uid(), conversation_id)
  );

-- ---------------------------------------------------------------------------
-- 4. Reports: users file their own, untriaged; content auto-hides.
drop policy reports_insert_own on reports;
create policy reports_insert_own on reports
  for insert to authenticated with check (
    reporter_id = auth.uid()
    and status = 'open' and priority = 'normal' and legal_hold = false
    and handled_by is null and handled_at is null and resolution_notes is null
  );

create or replace function private.apply_report()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  reporters int;
  hide boolean;
begin
  if new.reason = 'nudity' then
    update reports set priority = 'urgent' where id = new.id;
  end if;
  if new.target_type not in ('post', 'comment') then return null; end if;

  select count(distinct reporter_id) into reporters from reports
    where target_type = new.target_type and target_id = new.target_id
      and reporter_id is not null;
  hide := reporters >= 3 or new.reason = 'nudity';

  if new.target_type = 'post' then
    update posts set
      report_count = reporters,
      status = case when hide and status = 'published' then 'hidden' else status end,
      hidden_at = case when hide and status = 'published' then now() else hidden_at end
    where id = new.target_id;
  else
    update comments set
      report_count = reporters,
      status = case when hide and status = 'published' then 'hidden' else status end
    where id = new.target_id;
  end if;
  return null;
end;
$$;
create trigger reports_apply after insert on reports
  for each row execute function private.apply_report();

-- ---------------------------------------------------------------------------
-- 5. Supabase grants EXECUTE on new public functions to anon by default, and
-- §7's `revoke ... from public` does not remove that grant.
revoke execute on function check_fingerprint(text) from anon;
revoke execute on function accept_message_request(uuid) from anon;
alter default privileges in schema public revoke execute on functions from anon;
