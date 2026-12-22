-- Kampus: Expo push tokens, one row per app install (mobile plan phase 6).
--
-- The app's twin of push_subscriptions (migration 14). Only the server writes rows
-- (POST /api/push/expo, service role), so a token always belongs to whoever signed in
-- on that phone last. Students can see and remove their own installs; nothing else.
-- SECURITY: tokens are only ever sent to Expo's fixed push address, never to a
-- user-supplied URL (§10 SSRF), so the check below only allows Expo's token format.

create table push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  token text not null unique
    check (token ~ '^ExponentPushToken\[[A-Za-z0-9_-]{1,200}\]$'),
  platform text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default now()
);
create index push_tokens_user_idx on push_tokens (user_id);

alter table push_tokens enable row level security;
revoke insert, update on push_tokens from anon, authenticated;

create policy push_tokens_read_own on push_tokens
  for select to authenticated using (user_id = auth.uid());
create policy push_tokens_delete_own on push_tokens
  for delete to authenticated using (user_id = auth.uid());
