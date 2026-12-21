-- Migration 31: campus noticeboard and lost and found (decided by the user, 2026-12-21).
--
-- A board post is a post with kind 'lost', 'found' or 'notice'. It reuses photos (§10
-- pipeline), comments, likes, saves, reports, edits and message requests.
--   - Anyone active can post once their 24h new-account wait is over (no student ID).
--   - 0 to 2 photos (checked in the app). No price.
--   - 3 board posts a day in total, counted apart from selling and "Looking for".
--   - On the board for 14 days, or until the author closes it (sale_state 'sold' means
--     "Returned" for lost and found, "Closed" for notices).
--   - Their own section only: feed_page, explore_page and alerts already keep to 'offer'.

alter table posts drop constraint posts_kind_check;
alter table posts add constraint posts_kind_check check (kind in ('offer', 'wanted', 'lost', 'found', 'notice'));
alter table posts add constraint posts_board_no_price check (kind not in ('lost', 'found', 'notice') or price_ghs is null);
create index posts_board_idx on posts (created_at desc)
  where kind in ('lost', 'found', 'notice') and status = 'published';

-- Migration 27's policy, with board posts under the same rule as requests.
drop policy posts_insert_own on posts;
create policy posts_insert_own on posts
  for insert to authenticated with check (
    author_id = auth.uid() and status = 'published'
    and report_count = 0 and hidden_at is null
    and (
      (kind = 'offer' and private.is_active_seller(auth.uid()))
      or (kind in ('wanted', 'lost', 'found', 'notice') and private.is_active_user(auth.uid())
          and exists (select 1 from profiles pr where pr.id = auth.uid() and pr.can_send_messages_after <= now()))
    )
  );

-- 3 a day: selling, requests, and the board (all three board kinds together).
create or replace function enforce_post_limit()
returns trigger language plpgsql as $$
declare v_kinds text[] := case when new.kind in ('lost', 'found', 'notice')
  then array['lost', 'found', 'notice'] else array[new.kind] end;
begin
  if (select count(*) from posts
      where author_id = new.author_id and kind = any (v_kinds)
        and created_at > now() - interval '24 hours') >= 3 then
    raise exception 'post limit reached (3 per 24h)';
  end if;
  return new;
end;
$$;

-- Open board posts from the last 14 days, newest first. p_kind null = all three.
-- SECURITY INVOKER: posts_read applies; blocked people are left out either way.
create or replace function public.board_page(p_kind text, p_campus uuid, p_offset int default 0, p_limit int default 30)
returns table (id uuid)
language plpgsql stable security invoker set search_path = public as $$
#variable_conflict use_column
begin
  if p_kind is not null and p_kind not in ('lost', 'found', 'notice') then
    raise exception 'unknown board kind %', p_kind;
  end if;
  return query
    select p.id from posts p
    where p.kind in ('lost', 'found', 'notice') and (p_kind is null or p.kind = p_kind)
      and p.status = 'published' and p.sale_state <> 'sold'
      and p.created_at > now() - interval '14 days'
      and (p_campus is null or p.campus_id = p_campus)
      and not private.is_blocked_between(auth.uid(), p.author_id)
    order by p.created_at desc, p.id desc
    limit least(greatest(coalesce(p_limit, 30), 1), 50)
    offset greatest(coalesce(p_offset, 0), 0);
end;
$$;
revoke all on function public.board_page(text, uuid, int, int) from public, anon;
grant execute on function public.board_page(text, uuid, int, int) to authenticated;

-- No handovers on the board: a returned item isn't a sale, so it mustn't add to a
-- seller's "N handovers" reputation (or let two friends farm it).
create or replace function private.guard_handover_kind()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from posts p where p.id = new.post_id and p.kind in ('lost', 'found', 'notice')) then
    raise exception 'no handovers for board posts';
  end if;
  return new;
end;
$$;
create trigger handovers_board_guard before insert on handovers
  for each row execute function private.guard_handover_kind();
