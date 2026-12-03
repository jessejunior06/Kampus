-- Kampus spec §7, copied verbatim. Do not edit; add new migrations instead.

-- Prevent users from self-upgrading tier, self-unbanning, or shortening cooldown
create or replace function guard_profile_fields()
returns trigger language plpgsql as $$
begin
  if auth.uid() = old.id then
    if new.tier <> old.tier then raise exception 'tier changes require review'; end if;
    if new.status <> old.status and new.status <> 'deleted' then
      raise exception 'status changes require moderation'; end if;
    if new.can_send_messages_after < old.can_send_messages_after then
      raise exception 'cooldown cannot be shortened'; end if;
  end if;
  return new;
end;
$$;
create trigger profiles_guard before update on profiles
  for each row execute function guard_profile_fields();

-- 3 posts per 24h
create or replace function enforce_post_limit()
returns trigger language plpgsql as $$
begin
  if (select count(*) from posts
      where author_id = new.author_id
        and created_at > now() - interval '24 hours') >= 3 then
    raise exception 'post limit reached (3 per 24h)';
  end if;
  return new;
end;
$$;
create trigger posts_limit before insert on posts
  for each row execute function enforce_post_limit();

-- Cooldown on message requests
create or replace function enforce_message_cooldown()
returns trigger language plpgsql as $$
declare cooldown timestamptz;
begin
  select can_send_messages_after into cooldown from profiles where id = new.from_user_id;
  if cooldown > now() then raise exception 'account cooldown active until %', cooldown; end if;
  return new;
end;
$$;
create trigger mr_cooldown before insert on message_requests
  for each row execute function enforce_message_cooldown();

-- Accept request → create conversation + members atomically
create or replace function accept_message_request(request_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare req message_requests; conv_id uuid;
begin
  select * into req from message_requests where id = request_id for update;
  if req is null then raise exception 'request not found'; end if;
  if req.to_user_id <> auth.uid() then raise exception 'not authorized'; end if;
  if req.status <> 'pending' then raise exception 'already handled'; end if;
  insert into conversations (post_id) values (req.post_id) returning id into conv_id;
  insert into conversation_members (conversation_id, user_id)
    values (conv_id, req.from_user_id), (conv_id, req.to_user_id);
  update message_requests set status = 'accepted', responded_at = now() where id = request_id;
  return conv_id;
end;
$$;
revoke all on function accept_message_request(uuid) from public;
grant execute on function accept_message_request(uuid) to authenticated;

-- Fingerprint check (aggregate only — never leaks other users' IDs)
create or replace function check_fingerprint(fingerprint_hash text)
returns table (user_count int, action text)
language plpgsql security definer set search_path = public as $$
declare cnt int;
begin
  select count(distinct user_id) into cnt from device_fingerprints
    where device_fingerprints.fingerprint_hash = check_fingerprint.fingerprint_hash;
  return query select cnt, case when cnt >= 3 then 'flag' when cnt >= 2 then 'watch' else 'ok' end;
end;
$$;
revoke all on function check_fingerprint(text) from public;
grant execute on function check_fingerprint(text) to authenticated;
