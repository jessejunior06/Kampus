-- Kampus migration 18: QR handover receipts (§9 /handover/new + /handover/scan, §10, §14).
--
--   1. A 6-digit fallback code beside the QR token. Stored as
--      sha256(token_hash || ':' || code), so the same code means nothing on another handover.
--   2. The hashes are never readable by signed-in users. Otherwise a seller could
--      read code_hash and try all 1,000,000 codes offline, confirming without the buyer.
--   3. Codes are made only through create_handover(): the buyer must have had a
--      message request about the post accepted by the seller, so strangers can't pile
--      up confirmed handovers for someone. A new code ends the buyer's previous one.
--   4. Confirming by token or code returns a status instead of raising, so a wrong
--      code can be counted: 10 wrong codes per seller per hour, enforced here, where
--      a direct API call can't skip it.

alter table handovers add column code_hash text;
create index handovers_token_idx on handovers (token_hash);

-- 2. Column privileges: everything but the two hashes.
revoke select on handovers from anon, authenticated;
grant select (id, post_id, buyer_id, seller_id, expires_at, confirmed_at, confirmed_by, created_at)
  on handovers to authenticated;

-- 3. No direct inserts any more (migration 4's policy allowed them without the request check).
drop policy handovers_insert_buyer on handovers;

-- Wrong-code log. The private schema has no table grants, so only the functions below see it.
create table private.handover_code_attempts (
  user_id uuid not null,
  at timestamptz not null default now()
);
create index handover_code_attempts_idx on private.handover_code_attempts (user_id, at);
-- §10 "RLS everywhere". No policies: users can't touch it. The security-definer
-- functions below run as the table owner, which RLS doesn't apply to.
alter table private.handover_code_attempts enable row level security;

create or replace function create_handover(p_post_id uuid, p_token_hash text, p_code_hash text)
returns table (id uuid, expires_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  v_buyer uuid := auth.uid();
  v_seller uuid;
begin
  if v_buyer is null then raise exception 'not signed in'; end if;
  if p_token_hash !~ '^[0-9a-f]{64}$' or p_code_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'bad hash'; end if;
  select p.author_id into v_seller from posts p where p.id = p_post_id and p.status = 'published';
  if v_seller is null then raise exception 'post not found'; end if;
  if v_seller = v_buyer then raise exception 'own post'; end if;
  if not private.is_active_user(v_buyer) or not private.is_active_user(v_seller) then
    raise exception 'account not active'; end if;
  if private.is_blocked_between(v_buyer, v_seller) then raise exception 'blocked'; end if;
  if not exists (
    select 1 from message_requests r
    where r.from_user_id = v_buyer and r.to_user_id = v_seller
      and r.post_id = p_post_id and r.status = 'accepted'
  ) then raise exception 'no accepted request'; end if;
  if (select count(*) from handovers h
      where h.buyer_id = v_buyer and h.created_at > now() - interval '1 hour') >= 20 then
    raise exception 'too many codes'; end if;

  -- One live code per buyer and post.
  update handovers h set expires_at = now()
    where h.buyer_id = v_buyer and h.post_id = p_post_id
      and h.confirmed_at is null and h.expires_at > now();

  return query
    insert into handovers (post_id, buyer_id, seller_id, token_hash, code_hash, expires_at)
    values (p_post_id, v_buyer, v_seller, p_token_hash, p_code_hash, now() + interval '15 minutes')
    returning handovers.id, handovers.expires_at;
end;
$$;

-- Shared last step. Not callable by users: it trusts the row it is given.
create or replace function private.complete_handover(h handovers)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_at timestamptz := now();
begin
  if private.is_blocked_between(h.buyer_id, h.seller_id) then
    return jsonb_build_object('status', 'not_found'); end if;
  if h.confirmed_at is not null then
    return jsonb_build_object('status', 'already', 'handover_id', h.id, 'confirmed_at', h.confirmed_at); end if;
  if h.expires_at <= v_at then
    return jsonb_build_object('status', 'expired'); end if;
  update handovers set confirmed_at = v_at, confirmed_by = auth.uid() where handovers.id = h.id;
  return jsonb_build_object('status', 'confirmed', 'handover_id', h.id, 'confirmed_at', v_at,
    'buyer_id', h.buyer_id, 'post_id', h.post_id);
end;
$$;
revoke all on function private.complete_handover(handovers) from public, anon, authenticated;

-- Seller scanned the QR. Never logs the raw token (§10).
create or replace function confirm_handover_token(p_token text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare h handovers;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into h from handovers
    where token_hash = encode(digest(p_token, 'sha256'), 'hex') for update;
  if h.id is null or h.seller_id <> auth.uid() then
    return jsonb_build_object('status', 'not_found'); end if;
  return private.complete_handover(h);
end;
$$;

-- Seller typed the 6-digit code. Only the seller's own handovers from the last day match.
create or replace function confirm_handover_code(p_code text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  v_uid uuid := auth.uid();
  h handovers;
begin
  if v_uid is null then raise exception 'not signed in'; end if;
  delete from private.handover_code_attempts a where a.user_id = v_uid and a.at < now() - interval '1 hour';
  if (select count(*) from private.handover_code_attempts a where a.user_id = v_uid) >= 10 then
    return jsonb_build_object('status', 'too_many'); end if;

  if p_code ~ '^[0-9]{6}$' then
    select * into h from handovers
      where seller_id = v_uid and code_hash is not null
        and created_at > now() - interval '1 day'
        and code_hash = encode(digest(token_hash || ':' || p_code, 'sha256'), 'hex')
      -- On the rare clash, prefer the code that is still live.
      order by (confirmed_at is null and expires_at > now()) desc, created_at desc
      limit 1 for update;
  end if;
  if h.id is null then
    insert into private.handover_code_attempts (user_id) values (v_uid);
    return jsonb_build_object('status', 'invalid');
  end if;
  return private.complete_handover(h);
end;
$$;

revoke all on function create_handover(uuid, text, text) from public, anon;
revoke all on function confirm_handover_token(text) from public, anon;
revoke all on function confirm_handover_code(text) from public, anon;
grant execute on function create_handover(uuid, text, text) to authenticated;
grant execute on function confirm_handover_token(text) to authenticated;
grant execute on function confirm_handover_code(text) to authenticated;
