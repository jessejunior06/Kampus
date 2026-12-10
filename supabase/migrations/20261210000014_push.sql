-- Kampus: web push subscriptions, one row per browser (Week 2).
--
-- Only the server writes rows (POST /api/push/subscribe, service role), so a
-- browser's endpoint always belongs to whoever signed in on it last.
-- Students can see and remove their own devices; nothing else.

create table push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  endpoint text not null unique
    check (endpoint like 'https://%' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) between 1 and 200),
  auth text not null check (char_length(auth) between 1 and 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on push_subscriptions (user_id);

alter table push_subscriptions enable row level security;
revoke insert, update on push_subscriptions from anon, authenticated;

create policy push_read_own on push_subscriptions
  for select to authenticated using (user_id = auth.uid());
create policy push_delete_own on push_subscriptions
  for delete to authenticated using (user_id = auth.uid());
