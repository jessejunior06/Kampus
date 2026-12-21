-- Migration 30: saved-search alerts and price-drop alerts (decided by the user, 2026-12-21).
--
-- Saved searches ("Tell me when someone posts Printing at KNUST"):
--   - Up to 5 per person: up to 3 keywords, a category and/or a campus (keywords or a
--     category required). Made only through create_search_alert, which also writes a label.
--   - A new item for sale that matches (title or description has every keyword) notifies
--     the owner. At most one new line every 6 hours per alert: more matches add to its count.
--   - Never for your own posts, people blocked either way, or "Looking for" requests.
--   - An alert pauses after 60 days without the person reading their notifications;
--     resume_search_alerts turns them back on.
-- Price drops:
--   - When a post someone saved gets cheaper than its lowest price so far, savers are told.
--     Once a day per post, never for sold posts. Raising the price then dropping it back
--     doesn't count. lowest_price and price_drop_notified_at are set by the database only.

create table search_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  keywords text[] not null default '{}',
  category text,
  campus_id uuid references campuses(id) on delete cascade,
  label text not null,
  last_used_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check (cardinality(keywords) <= 3),
  check (category is not null or cardinality(keywords) > 0),
  unique nulls not distinct (user_id, keywords, category, campus_id)
);
create index search_alerts_user_idx on search_alerts (user_id, created_at);
alter table search_alerts enable row level security;
revoke insert, update on search_alerts from anon, authenticated;
create policy alerts_read_own on search_alerts for select to authenticated using (user_id = auth.uid());
create policy alerts_delete_own on search_alerts for delete to authenticated using (user_id = auth.uid());

create or replace function public.create_search_alert(p_keywords text[], p_category text, p_campus uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_words text[];
  v_campus_name text;
  v_label text;
  v_id uuid;
begin
  -- SECURITY: only active accounts, 5 alerts each
  if auth.uid() is null or not private.is_active_user(auth.uid()) then raise exception 'not allowed'; end if;
  if cardinality(coalesce(p_keywords, '{}')) > 3 then raise exception 'up to 3 keywords'; end if;
  select coalesce(array_agg(distinct w order by w), '{}') into v_words
    from (select lower(btrim(k)) as w from unnest(coalesce(p_keywords, '{}')) k) t where w <> '';
  if exists (select 1 from unnest(v_words) w where w !~ '^[a-z0-9][a-z0-9.+#-]{1,29}$') then
    raise exception 'each keyword is 2 to 30 letters or numbers';
  end if;
  if p_category is not null and p_category not in ('Thrift', 'Food', 'Printing', 'Hair', 'Tech', 'Services', 'Other') then
    raise exception 'unknown category';
  end if;
  if cardinality(v_words) = 0 and p_category is null then raise exception 'pick a keyword or a category'; end if;
  if p_campus is not null then
    select name into v_campus_name from campuses where id = p_campus and is_active;
    if v_campus_name is null then raise exception 'unknown campus'; end if;
  end if;
  if (select count(*) from search_alerts where user_id = auth.uid()) >= 5 then raise exception 'you can have 5 alerts'; end if;

  -- Keywords keep the order typed for the label, deduplicated.
  select coalesce(array_agg(w order by first), '{}') into v_words from (
    select lower(btrim(k)) as w, min(ord) as first
    from unnest(coalesce(p_keywords, '{}')) with ordinality as u(k, ord)
    where btrim(k) <> '' group by lower(btrim(k))
  ) t;
  v_label := concat_ws(' ',
    case when cardinality(v_words) > 0 then '"' || array_to_string(v_words, ' ') || '"' end,
    case when p_category is not null then case when cardinality(v_words) > 0 then 'in ' end || p_category end,
    case when v_campus_name is not null then 'at ' || v_campus_name end);
  v_label := regexp_replace(v_label, '^in ', '');

  insert into search_alerts (user_id, keywords, category, campus_id, label)
    values (auth.uid(), v_words, p_category, p_campus, v_label)
    on conflict do nothing returning id into v_id;
  if v_id is null then raise exception 'you already have this alert'; end if;
  return v_id;
end;
$$;
revoke all on function public.create_search_alert(text[], text, uuid) from public, anon;
grant execute on function public.create_search_alert(text[], text, uuid) to authenticated;

create or replace function public.resume_search_alerts()
returns void language sql security definer set search_path = public as $$
  update search_alerts set last_used_at = now() where user_id = auth.uid();
$$;
revoke all on function public.resume_search_alerts() from public, anon;
grant execute on function public.resume_search_alerts() to authenticated;

-- Migration 25's version, plus: reading notifications keeps your alerts going.
-- DEFINER so it can touch search_alerts; both updates are limited to auth.uid().
create or replace function public.mark_notifications_read()
returns void language plpgsql security definer set search_path = public as $$
begin
  update notifications set read_at = now() where user_id = auth.uid() and read_at is null;
  update search_alerts set last_used_at = now() where user_id = auth.uid();
end;
$$;
revoke all on function public.mark_notifications_read() from public, anon;
grant execute on function public.mark_notifications_read() to authenticated;

create or replace function private.match_search_alerts()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  a search_alerts;
  v_text text := lower(new.title || ' ' || coalesce(new.body, ''));
  recent notifications;
begin
  if new.status <> 'published' or new.kind <> 'offer' then return new; end if;
  for a in
    select * from search_alerts sa
    where sa.user_id <> new.author_id
      and sa.last_used_at > now() - interval '60 days'
      and (sa.category is null or sa.category = new.category)
      and (sa.campus_id is null or sa.campus_id = new.campus_id)
      and not exists (select 1 from unnest(sa.keywords) k where position(k in v_text) = 0)
      and not private.is_blocked_between(sa.user_id, new.author_id)
  loop
    select * into recent from notifications n
      where n.user_id = a.user_id and n.type = 'search_alert' and n.payload->>'alert_id' = a.id::text
      order by (n.read_at is null) desc, n.created_at desc limit 1 for update;
    if recent.id is not null and recent.read_at is null then
      -- Add to the unread line; it comes back to the top at most every 6 hours.
      update notifications set
        payload = payload || jsonb_build_object('count', coalesce((payload->>'count')::int, 1) + 1, 'post_id', new.id, 'actor_id', new.author_id),
        created_at = case when created_at < now() - interval '6 hours' then now() else created_at end
      where id = recent.id;
    elsif recent.id is null or recent.created_at < now() - interval '6 hours' then
      perform private.notify(a.user_id, new.author_id, 'search_alert',
        jsonb_build_object('alert_id', a.id, 'label', a.label, 'count', 1, 'post_id', new.id));
    end if;
  end loop;
  return new;
end;
$$;
create trigger posts_search_alerts after insert on posts
  for each row execute function private.match_search_alerts();

-- Price drops.
alter table posts
  add column lowest_price numeric(10,2),
  add column price_drop_notified_at timestamptz;
update posts set lowest_price = price_ghs where lowest_price is null;

create or replace function private.track_price()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_floor numeric;
  s record;
begin
  if tg_op = 'INSERT' then
    new.lowest_price := new.price_ghs;
    new.price_drop_notified_at := null;
    return new;
  end if;
  -- SECURITY: database-only columns; whatever a client sent is ignored
  new.lowest_price := old.lowest_price;
  new.price_drop_notified_at := old.price_drop_notified_at;
  if new.price_ghs is null or new.price_ghs is not distinct from old.price_ghs then return new; end if;
  v_floor := coalesce(old.lowest_price, old.price_ghs);
  if v_floor is not null and new.price_ghs < v_floor
     and new.status = 'published' and new.sale_state <> 'sold' and new.kind = 'offer'
     and (old.price_drop_notified_at is null or old.price_drop_notified_at < now() - interval '1 day') then
    for s in select sp.user_id from saved_posts sp where sp.post_id = new.id loop
      perform private.notify(s.user_id, new.author_id, 'price_drop',
        jsonb_build_object('post_id', new.id, 'old_price', v_floor, 'new_price', new.price_ghs));
    end loop;
    new.price_drop_notified_at := now();
  end if;
  new.lowest_price := least(coalesce(v_floor, new.price_ghs), new.price_ghs);
  return new;
end;
$$;
create trigger posts_track_price before insert or update on posts
  for each row execute function private.track_price();
