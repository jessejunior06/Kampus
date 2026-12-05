-- Kampus: likes, saves and comments (§12 Week 1 task 8).
-- Rules not in the spec, approved by the user on 2026-12-05:
--   comments are 1–300 characters, 30 per user per hour, and accounts in their
--   first 24 hours can't put links or phone numbers in them (the §10 message
--   rule, applied to comments so new accounts can't spam contact links).
--
-- Also tightens the §6 policies: you can only like, save or comment on a post
-- you can see (published, not blocked either way), only while your account is
-- active, and comments vanish when their post is hidden.

create or replace function private.is_active_user(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = uid and status = 'active');
$$;

-- §10 link blocking: wa.me, t.me, bit.ly, http(s)://, +233…, 0XXXXXXXXX
-- (spaces or dashes allowed inside the number). Reused by messages later.
create or replace function private.has_contact_link(body text)
returns boolean language sql immutable set search_path = public as $$
  select coalesce(body, '') ~* '(wa\.me|t\.me|bit\.ly|https?://|\+\s*233|(^|[^0-9])0[0-9]{2}[\s-]?[0-9]{3}[\s-]?[0-9]{4}([^0-9]|$))';
$$;

-- Likes ---------------------------------------------------------------------
-- The posts subquery runs with the caller's RLS, so it only finds posts they can see.
drop policy likes_write_own on post_likes;
create policy likes_insert_own on post_likes
  for insert to authenticated with check (
    user_id = auth.uid() and private.is_active_user(auth.uid())
    and exists (select 1 from posts p where p.id = post_likes.post_id and p.status = 'published')
  );
create policy likes_delete_own on post_likes
  for delete to authenticated using (user_id = auth.uid());

-- Saves ---------------------------------------------------------------------
drop policy saves_own on saved_posts;
create policy saves_read_own on saved_posts
  for select to authenticated using (user_id = auth.uid());
create policy saves_insert_own on saved_posts
  for insert to authenticated with check (
    user_id = auth.uid() and private.is_active_user(auth.uid())
    and exists (select 1 from posts p where p.id = saved_posts.post_id and p.status = 'published')
  );
create policy saves_delete_own on saved_posts
  for delete to authenticated using (user_id = auth.uid());

-- Comments ------------------------------------------------------------------
alter table comments add constraint comments_body_length
  check (char_length(btrim(body)) >= 1 and char_length(body) <= 300);

drop policy comments_read on comments;
create policy comments_read on comments
  for select to authenticated using (
    exists (select 1 from posts p where p.id = comments.post_id and p.status = 'published')
    and (
      author_id = auth.uid()
      or (status = 'published' and not private.is_blocked_between(auth.uid(), author_id))
    )
  );

drop policy comments_insert_own on comments;
create policy comments_insert_own on comments
  for insert to authenticated with check (
    author_id = auth.uid() and status = 'published' and report_count = 0
    and private.is_active_user(auth.uid())
    and exists (select 1 from posts p where p.id = comments.post_id and p.status = 'published')
    and not private.is_blocked_between(auth.uid(), private.post_author(post_id))
  );

create or replace function private.guard_comment()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  joined timestamptz;
  recent int;
begin
  select created_at into joined from profiles where id = new.author_id;
  if joined > now() - interval '24 hours' and private.has_contact_link(new.body) then
    raise exception 'links and phone numbers are blocked for new accounts';
  end if;
  select count(*) into recent from comments
    where author_id = new.author_id and created_at > now() - interval '1 hour';
  if recent >= 30 then
    raise exception 'comment limit reached (30 per hour)';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_comment() from public;
create trigger comments_guard before insert on comments
  for each row execute function private.guard_comment();
