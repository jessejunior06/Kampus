-- Kampus spec §5, copied verbatim. Do not edit; add new migrations instead.

create extension if not exists "pgcrypto";

create table campuses (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  city text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  campus_id uuid references campuses(id),
  display_name text not null,
  display_name_lower text generated always as (lower(display_name)) stored,
  bio text,
  avatar_path text,
  city text,
  tier smallint not null default 0 check (tier between 0 and 2),
  can_send_messages_after timestamptz not null default now() + interval '24 hours',
  status text not null default 'active'
    check (status in ('active','suspended','banned','deleted')),
  banned_reason text,
  banned_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_campus_name_idx
  on profiles (campus_id, display_name_lower) where status <> 'deleted';

create table device_fingerprints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  fingerprint_hash text not null,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  unique (user_id, fingerprint_hash)
);
create index fp_hash_idx on device_fingerprints (fingerprint_hash);

create table verification_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  document_path text not null,
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  reviewed_by uuid references profiles(id),
  reviewed_at timestamptz,
  review_notes text,
  delete_after timestamptz not null default now() + interval '24 hours',
  created_at timestamptz not null default now()
);
create index vs_pending_idx on verification_submissions (status, created_at)
  where status = 'pending';

create table posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  body text,
  price_ghs numeric(10,2),
  category text not null,
  campus_id uuid references campuses(id),
  media jsonb not null default '[]'::jsonb,
  status text not null default 'published'
    check (status in ('published','hidden','removed')),
  report_count int not null default 0,
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index posts_feed_idx on posts (status, created_at desc);
create index posts_author_idx on posts (author_id, created_at desc);

create table post_likes (
  post_id uuid not null references posts(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts(id) on delete cascade,
  author_id uuid not null references profiles(id) on delete cascade,
  body text not null,
  status text not null default 'published'
    check (status in ('published','hidden','removed')),
  report_count int not null default 0,
  created_at timestamptz not null default now()
);
create index comments_post_idx on comments (post_id, created_at);

create table saved_posts (
  user_id uuid not null references profiles(id) on delete cascade,
  post_id uuid not null references posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table conversations (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references posts(id) on delete set null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create table conversation_members (
  conversation_id uuid not null references conversations(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  last_read_at timestamptz,
  is_muted boolean not null default false,
  primary key (conversation_id, user_id)
);
create index cm_user_idx on conversation_members (user_id);

create table message_requests (
  id uuid primary key default gen_random_uuid(),
  from_user_id uuid not null references profiles(id) on delete cascade,
  to_user_id uuid not null references profiles(id) on delete cascade,
  post_id uuid references posts(id) on delete set null,
  context_label text,
  status text not null default 'pending'
    check (status in ('pending','accepted','declined','expired')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (from_user_id, to_user_id, post_id)
);
create index mr_to_idx on message_requests (to_user_id, status, created_at desc);

create table messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  sender_id uuid not null references profiles(id) on delete cascade,
  body text,
  media_path text,
  media_expires_at timestamptz,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index messages_conv_idx on messages (conversation_id, created_at desc);

create table social_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  platform text not null
    check (platform in ('whatsapp','instagram','snapchat','tiktok','x')),
  url text not null,
  visibility text not null default 'nobody'
    check (visibility in ('nobody','request_accepted','everyone')),
  created_at timestamptz not null default now(),
  unique (user_id, platform)
);

create table blocks (
  blocker_id uuid not null references profiles(id) on delete cascade,
  blocked_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on blocks (blocked_id);

create table reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references profiles(id) on delete cascade,
  target_type text not null check (target_type in ('post','comment','message','user')),
  target_id uuid not null,
  reason text not null check (reason in (
    'scam_or_no_delivery','impersonation','counterfeit','nudity',
    'harassment','spam','wrong_category','other'
  )),
  details text,
  evidence jsonb not null default '{}'::jsonb,
  status text not null default 'open'
    check (status in ('open','reviewing','actioned','dismissed')),
  priority text not null default 'normal' check (priority in ('normal','urgent')),
  legal_hold boolean not null default false,
  handled_by uuid references profiles(id),
  handled_at timestamptz,
  resolution_notes text,
  created_at timestamptz not null default now()
);
create index reports_queue_idx on reports (status, priority desc, created_at)
  where status in ('open','reviewing');

create table moderation_actions (
  id uuid primary key default gen_random_uuid(),
  report_id uuid references reports(id) on delete set null,
  admin_id uuid not null references profiles(id),
  target_user_id uuid references profiles(id),
  action text not null,
  notes text,
  created_at timestamptz not null default now()
);

create table audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references profiles(id),
  actor_role text,
  action text not null,
  entity_type text,
  entity_id uuid,
  ip inet,
  created_at timestamptz not null default now()
);

create table handovers (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts(id),
  buyer_id uuid not null references profiles(id),
  seller_id uuid not null references profiles(id),
  token_hash text not null,
  expires_at timestamptz not null,
  confirmed_at timestamptz,
  confirmed_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create index handovers_buyer_idx on handovers (buyer_id, created_at desc);
create index handovers_seller_idx on handovers (seller_id, confirmed_at)
  where confirmed_at is not null;

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notif_user_idx on notifications (user_id, created_at desc);
