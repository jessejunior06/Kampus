-- Migration 28: reviews after a QR handover (decided by the user, 2026-12-21).
--
--   - Only the buyer and seller of a confirmed handover can review, each other, once each,
--     within 14 days of it. 1 to 5 stars and an optional line of up to 140 characters,
--     no links or phone numbers (private.has_contact_link).
--   - Blind: neither sees the other's review until both are in or the 14 days end, so
--     nobody rates low to get back at a low rating.
--   - Profiles show the average of revealed reviews, counting only each reviewer's newest,
--     so two accounts swapping handovers can't stack ratings. The app shows an average
--     from 3 reviewers up.
--   - Reviews can be reported; admins hide or restore them through admin_moderate.
--   - Written only through submit_review (SECURITY DEFINER): no insert, update or delete
--     for users.

create table reviews (
  id uuid primary key default gen_random_uuid(),
  handover_id uuid not null references handovers(id) on delete cascade,
  reviewer_id uuid not null references profiles(id) on delete cascade,
  reviewee_id uuid not null references profiles(id) on delete cascade,
  role text not null check (role in ('buyer', 'seller')),   -- the reviewer's side of the handover
  rating smallint not null check (rating between 1 and 5),
  body text check (char_length(body) <= 140),
  status text not null default 'published' check (status in ('published', 'hidden')),
  created_at timestamptz not null default now(),
  unique (handover_id, reviewer_id),
  check (reviewer_id <> reviewee_id)
);
create index reviews_reviewee_idx on reviews (reviewee_id, created_at desc);
alter table reviews enable row level security;
revoke insert, update, delete on reviews from anon, authenticated;

-- Both reviews are in, or the 14-day window has ended. DEFINER: it counts the other
-- person's review, which the caller can't see yet.
create or replace function private.review_revealed(p_handover uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select (select count(*) from reviews r where r.handover_id = p_handover) >= 2
      or exists (select 1 from handovers h where h.id = p_handover
                 and h.confirmed_at < now() - interval '14 days');
$$;
revoke all on function private.review_revealed(uuid) from public, anon;
grant execute on function private.review_revealed(uuid) to authenticated;

-- Your own reviews always; others' once revealed, published, and not between blocked people.
create policy reviews_read on reviews
  for select to authenticated using (
    reviewer_id = auth.uid()
    or (status = 'published' and private.review_revealed(handover_id)
        and not private.is_blocked_between(auth.uid(), reviewer_id))
  );

create or replace function public.submit_review(p_handover uuid, p_rating int, p_body text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  h handovers;
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
  v_role text;
  v_other uuid;
  v_both boolean;
begin
  -- SECURITY: only an active account, and only someone in this handover
  if auth.uid() is null or not private.is_active_user(auth.uid()) then raise exception 'not allowed'; end if;
  select * into h from handovers where id = p_handover;
  if h.id is null or auth.uid() not in (h.buyer_id, h.seller_id) then raise exception 'handover not found'; end if;
  v_role := case when auth.uid() = h.buyer_id then 'buyer' else 'seller' end;
  v_other := case when v_role = 'buyer' then h.seller_id else h.buyer_id end;
  if private.is_blocked_between(auth.uid(), v_other) then raise exception 'handover not found'; end if;
  if h.confirmed_at is null then raise exception 'handover not confirmed'; end if;
  if h.confirmed_at < now() - interval '14 days' then raise exception 'review window closed'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'rating must be 1 to 5'; end if;
  if v_body is not null and char_length(v_body) > 140 then raise exception 'review too long'; end if;
  -- SECURITY: §10 link blocking — reviews are public, so never links or phone numbers
  if private.has_contact_link(v_body) then raise exception 'no links or phone numbers in reviews'; end if;

  insert into reviews (handover_id, reviewer_id, reviewee_id, role, rating, body)
    values (h.id, auth.uid(), v_other, v_role, p_rating, v_body)
    on conflict (handover_id, reviewer_id) do nothing;
  if not found then raise exception 'already reviewed'; end if;

  v_both := exists (select 1 from reviews r where r.handover_id = h.id and r.reviewer_id = v_other);
  perform private.notify(v_other, auth.uid(), case when v_both then 'reviews_revealed' else 'review_waiting' end,
    jsonb_build_object('handover_id', h.id, 'post_id', h.post_id));
  return jsonb_build_object('revealed', v_both);
end;
$$;
revoke all on function public.submit_review(uuid, int, text) from public, anon;
grant execute on function public.submit_review(uuid, int, text) to authenticated;

-- Profile reading. SECURITY INVOKER: reviews_read and profiles_read apply.
-- Only revealed, published reviews from active accounts.
create or replace function public.review_summary(p_user uuid)
returns table (review_count int, average numeric)
language sql stable security invoker set search_path = public as $$
  with newest as (
    select distinct on (r.reviewer_id) r.rating
    from reviews r join profiles a on a.id = r.reviewer_id and a.status = 'active'
    where r.reviewee_id = p_user and r.status = 'published' and private.review_revealed(r.handover_id)
    order by r.reviewer_id, r.created_at desc
  )
  select count(*)::int, round(avg(rating), 1) from newest;
$$;
revoke all on function public.review_summary(uuid) from public, anon;
grant execute on function public.review_summary(uuid) to authenticated;

create or replace function public.review_list(p_user uuid, p_limit int default 20)
returns table (
  id uuid, rating smallint, body text, role text, created_at timestamptz,
  reviewer_id uuid, reviewer_name text, reviewer_username text, reviewer_avatar text
)
language sql stable security invoker set search_path = public as $$
  select r.id, r.rating, r.body, r.role, r.created_at, a.id, a.display_name, a.username, a.avatar_path
  from reviews r join profiles a on a.id = r.reviewer_id and a.status = 'active'
  where r.reviewee_id = p_user and r.status = 'published' and private.review_revealed(r.handover_id)
  order by r.created_at desc, r.id
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;
revoke all on function public.review_list(uuid, int) from public, anon;
grant execute on function public.review_list(uuid, int) to authenticated;

-- Reports: reviews are a new target.
alter table reports drop constraint reports_target_type_check;
alter table reports add constraint reports_target_type_check
  check (target_type in ('post', 'comment', 'message', 'user', 'review'));

-- Migration 9's snapshot, plus reviews.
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
  elsif kind = 'review' then
    -- Only reviews the reporter can see: revealed and published (migration 28).
    select jsonb_build_object('reviewer_id', r.reviewer_id, 'reviewee_id', r.reviewee_id,
                              'rating', r.rating, 'body', r.body, 'handover_id', r.handover_id)
      into snap from reviews r
      where r.id = target and r.reviewer_id <> uid and r.status = 'published'
        and private.review_revealed(r.handover_id);
  end if;
  return snap;
end;
$$;
revoke all on function private.report_snapshot(uuid, text, uuid) from public, anon;
grant execute on function private.report_snapshot(uuid, text, uuid) to authenticated;

-- Migration 11's admin_moderate, plus hiding and restoring reviews.
create or replace function public.admin_moderate(
  p_admin uuid, p_report uuid, p_action text, p_notes text
) returns void
language plpgsql security definer set search_path = public as $$
declare
  rep reports;
  target_user uuid;
  notes text := nullif(left(btrim(coalesce(p_notes, '')), 1000), '');
begin
  if not exists (select 1 from admins where user_id = p_admin) then
    raise exception 'not an admin';
  end if;

  select * into rep from reports where id = p_report for update;
  if rep.id is null then raise exception 'report not found'; end if;

  target_user := case rep.target_type
    when 'post'    then (select author_id from posts where id = rep.target_id)
    when 'comment' then (select author_id from comments where id = rep.target_id)
    when 'message' then (select sender_id from messages where id = rep.target_id)
    when 'user'    then rep.target_id
    when 'review'  then (select reviewer_id from reviews where id = rep.target_id)
  end;

  if p_action in ('mute', 'suspend', 'ban') and target_user = p_admin then
    raise exception 'you can''t % yourself', p_action;
  end if;

  case p_action
    when 'hide' then
      case rep.target_type
        when 'post'    then update posts set status = 'hidden', hidden_at = now(), updated_at = now() where id = rep.target_id;
        when 'comment' then update comments set status = 'hidden' where id = rep.target_id;
        when 'message' then update messages set deleted_at = coalesce(deleted_at, now()) where id = rep.target_id;
        when 'review'  then update reviews set status = 'hidden' where id = rep.target_id;
        else raise exception 'can''t hide a user';
      end case;
    when 'restore' then
      case rep.target_type
        when 'post'    then update posts set status = 'published', hidden_at = null, updated_at = now() where id = rep.target_id;
        when 'comment' then update comments set status = 'published' where id = rep.target_id;
        when 'message' then update messages set deleted_at = null where id = rep.target_id;
        when 'review'  then update reviews set status = 'published' where id = rep.target_id;
        else raise exception 'can''t restore a user';
      end case;
    when 'warn' then
      if target_user is null then raise exception 'nobody to warn'; end if;
      insert into notifications (user_id, type, payload)
        values (target_user, 'moderation_warning', jsonb_build_object('report_id', rep.id, 'notes', notes));
    when 'mute' then
      update profiles set can_send_messages_after = greatest(can_send_messages_after, now() + interval '7 days'),
        updated_at = now() where id = target_user;
    when 'suspend' then
      update profiles set status = 'suspended', updated_at = now() where id = target_user;
    when 'ban' then
      update profiles set status = 'banned', banned_reason = notes, banned_at = now(), updated_at = now()
        where id = target_user;
    when 'reinstate' then
      update profiles set status = 'active', banned_reason = null, banned_at = null, updated_at = now()
        where id = target_user and status in ('suspended', 'banned');
    when 'dismiss' then
      null;
    else
      raise exception 'unknown action';
  end case;

  update reports set
    status = case when p_action = 'dismiss' then 'dismissed' else 'actioned' end,
    handled_by = p_admin, handled_at = now(), resolution_notes = notes
  where id = rep.id;

  insert into moderation_actions (report_id, admin_id, target_user_id, action, notes)
    values (rep.id, p_admin, target_user, p_action, notes);

  insert into audit_log (actor_id, actor_role, action, entity_type, entity_id)
    values (p_admin, 'admin', 'moderation.' || p_action, rep.target_type, rep.target_id);
end;
$$;

revoke all on function public.admin_moderate(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_moderate(uuid, uuid, text, text) to service_role;
