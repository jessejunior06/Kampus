# SlydThru — Build Specification

You are building **SlydThru**, a verified-student marketplace, feed and social
network for Ghanaian university students. This document is the source of truth. Do not
deviate from it without asking. If a requirement conflicts with a default
behavior, follow this document.

---

## 0. HARD RULES — read before anything else

**DO NOT build, suggest, or add:**
- Dating features, swipe/match flows, gender fields, age-range preferences
- Payments, escrow, holding of any money, Stripe/Paystack/Flutterwave integration
- IP-based rate limiting or IP-based account limits
- University email verification, `.edu.gh` domains, or SSO
- End-to-end encryption (server-side encryption + RLS only)
- Location, GPS, or geolocation permissions
- Phone number collection
- Group chats
- Reposts/shares-to-feed (share = copy link only)
- Third-party login (Google, Apple, Facebook)
- Fonts other than the three specified in §8
- shadcn's default Inter font, default purple, default shadows, default radii
- Feature flags, A/B testing, analytics beyond basic page views
- A second design system page — `/style` is the only one

**If the user asks for something on this list, refuse and explain why.**

---

## 1. Product in one paragraph

SlydThru is a mobile-first PWA where verified students can post items and services
they're selling, browse a feed of what other students are selling, and message
sellers directly. Money never moves through the app — payment is arranged
between buyer and seller directly (MoMo, cash on campus). SlydThru provides a
**QR handover confirmation** as a receipt: the buyer shows a QR, the seller
scans it, both parties get a timestamped record, and the seller's confirmed
handover count becomes a reputation signal. Identity is established through
tiered trust (email → manual student-ID review → handover history), not
university email.

**What makes SlydThru different:** verified student sellers, tagged business
chats ("About: [product]"), QR handover receipts, and a safety-first
moderation loop — all with a warm, printed-receipt aesthetic that doesn't
look like an AI-generated template.

**SlydThru connects students, not just buyers and sellers** (decided by the user,
2026-12-17): it is a **marketplace + feed + social network**. Every student has a
unique `@username`, can search for people by username or name, and can add
people like on Snapchat — when both have added each other, they can chat without
a message request. Selling is one part of it; you don't have to be a seller to be
found or to talk.

**What SlydThru is not:** a dating app, a payment platform, a place to move money,
an anonymous classifieds board.

**Name** (decided by the user, 2026-12-25): the app was called Kampus until 2026-12-25 and is now
**SlydThru** (capital S and T; `slydthru` in domains, usernames, the app slug and scheme). Domain:
slydthru.com. Wordmark: one line, `SlydThru .` with the orange dot. App icon: the "ST." monogram on
paper. Brand line: "Slide thru campus." App Store subtitle: "Buy, sell, link up on campus".
Internal names nobody sees keep `kampus` (phone storage keys, the install-ID salt, Redis prefixes,
cron job names, package names); see `docs/rename-plan.md` §2.

---

## 2. Tech stack — locked

| Layer | Choice | Notes |
|---|---|---|
| Framework | **Next.js 15 (App Router)** | TypeScript |
| UI primitives | **shadcn/ui** | Only use components we need; override all defaults per §8 |
| Styling | **Tailwind CSS v4** | Use `@theme` for tokens |
| Auth + DB + Storage | **Supabase** | Enable Passkeys (experimental), email OTP, Storage buckets |
| Rate limiting | **Upstash Redis** | Sliding window per user + per fingerprint |
| Bot protection | **Cloudflare Turnstile** | Signup + login only |
| Email | **Resend** | OTP delivery, notifications |
| Image moderation | **Sightengine** or **Google Vision SafeSearch** | Fail closed: if the API errors, hold the image for manual review |
| Fingerprint | **FingerprintJS** (open source) | Fingerprint as a signal only, never a hard ban |
| Icons | **Lucide React** | Weight varies by state (see §8) |
| Error tracking | **Sentry** | Free tier |
| Deploy | **Cloudflare Pages** or **Railway** | NOT Vercel free tier (commercial use forbidden) |
| Cron | **Supabase pg_cron** | Media deletion, message retention, request expiry |
| Mobile apps | **React Native + Expo** | iOS and Android from one codebase, in this repo under mobile/ (decided by the user, 2026-12-21). Plan: `docs/mobile-plan.md` (approved 2026-12-21): token sign-in alongside the cookie, Turnstile in a web view, random install ID as the §4 device signal, iPhone first, Expo EAS Build |

**Never** put `SUPABASE_SERVICE_ROLE_KEY` in client code. Only in `app/api/*/route.ts` and server-side helpers.

---

## 3. User model — trust tiers

Every profile has a `tier` (0, 1, or 2). Tiers are the sole identity anchor.

| Tier | Name | How | Unlocks |
|---|---|---|---|
| **0** | Email confirmed | Sign up + click verification | Browse, save, message sellers (24h cooldown) |
| **1** | Seller confirmed | Upload student ID or enrollment letter → **admin reviews manually** → **admin deletes the document within 24h** | Can create posts (sellers need this) |
| **2** | Reputation | Derived from confirmed handovers (not a manual tier change) | Badge: "N confirmed handovers" on profile |

Users start at Tier 0 with `can_send_messages_after = now() + interval '24 hours'`.

Sellers must be Tier 1 to post. Tier 0 users can browse, save, and message after cooldown.

**Tier 1 review is manual by the admin** via the admin console. Review criteria written down before launch:
- Reject if: ID is unreadable, name doesn't match display name, ID is clearly not from a Ghanaian tertiary institution, or the user has an open report
- Approve if: name matches, institution is recognisable, and there's no block history
- On either outcome, DELETE the uploaded document within 24h (DB row deleted; storage object deleted)

---

## 4. Account & device limits

**Identity = verified email.** One email = one account. Enforced by auth system.

**Fingerprint as signal (never hard ban):**
- On signup, compute FingerprintJS `visitorId`
- Insert into `device_fingerprints (user_id, fingerprint_hash)`
- Call RPC `check_fingerprint(hash)` — returns `(user_count, action)` where action is `ok` (0-1 accounts), `watch` (2), `flag` (3+)
- If `flag`: set the new profile's `status = 'suspended'` server-side (via service role), create a `reports` row with `reason='other'`, `details='Fingerprint used by 3+ accounts'`, `priority='urgent'`
- **Never auto-ban.** Admin reviews in console.
- User can submit an appeal (a textarea in the suspended screen that creates a row in `reports` with `target_type='user'`, `reason='other'`, `details` prefixed `[APPEAL]`).

**Email blocklist:**
- Use the `disposable-email-domains` npm package
- Reject signups where domain is in the list
- Error message: "Please use a permanent email address."

**Turnstile:** required on signup and login. Fail → "Couldn't verify you're human. Try again."

---

## 5. Database schema

All tables have RLS enabled. All tables have RLS policies (see §6).

```sql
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
```

Seed: create 3 rows in `campuses` ("University of Ghana", "KNUST", "UCC") — user will edit.

### Additions — usernames and adding people (2026-12-17)

**Part 1 — usernames (migration 20):**

```sql
alter table profiles
  add column username text,               -- stored lowercase; null only for accounts made before usernames
  add column username_changed_at timestamptz;
-- 3–20 chars: a–z, 0–9, '.', '_'; starts and ends with a letter or digit; no '..';
-- no phone numbers (9+ digits in a row, or private.has_contact_link); not a reserved name
create unique index profiles_username_idx on profiles (username);
```

- Set at onboarding (required for new accounts). Accounts made before usernames are asked once to pick one.
- Changeable in settings **at most once every 30 days** (enforced by a trigger; `username_changed_at` is set by the database, never the client).
- Reserved names: admin, administrator, kampus, slydthru, slydethru, slidethru (migration 33), support, help, moderator, mod, official, security, staff, team, system, root, null, undefined, me, settings, explore, chats, profile, create, verify, handover, login, onboarding, api.
- `search_people(p_query, p_offset, p_limit)` — SECURITY INVOKER; active accounts only, never yourself, never anyone blocked either way. Matches username prefix or display name words. Exact username first.

**Part 2 — adding people (migration 21):**

```sql
create table connections (
  from_user_id uuid not null references profiles(id) on delete cascade,
  to_user_id   uuid not null references profiles(id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (from_user_id, to_user_id),
  check (from_user_id <> to_user_id)
);
```

- "Add" is one-way; two adds = friends. Adding back opens a conversation (or accepts the pending message request between them) atomically, in a SECURITY DEFINER function.
- Message requests still work for people who haven't added you.
- The 24h new-account cooldown and the §10 first-24h link block still apply to friends.
- Blocking removes connections both ways. Adds are rate-limited (50 a day). No public friend or follower counts.
- `add_person(p_user)` returns `{status: 'added' | 'friends', conversation_id}`; `connection_state(p_user)` and `added_me(p_limit)` are SECURITY INVOKER. No insert policy on `connections`: adds go through `add_person`.
- Removing an add is silent; any chat stays. "Download my data" includes the people you added, not who added you.

### Additions — Sold / Reserved and editing posts (migration 24, decided by the user 2026-12-20)

```sql
alter table posts
  add column sale_state text not null default 'available'
    check (sale_state in ('available','reserved','sold')),
  add column edited_at timestamptz;   -- set by the database, never the client
```

- `sale_state` is the seller's own label; `status` stays moderation-only. Sold posts leave Home and Explore and take no new message requests, but still open by link, on the seller's profile and in saved lists, with a "Sold" stamp. Reserved posts stay everywhere with a "Reserved" chip.
- Authors edit title, price, category, campus and description (`PATCH /api/posts/[id]`, same rules as `/create`, 20 edits a day). Photos can't change (delete and post again); `guard_post_fields` also blocks changing `media` and `created_at`. Edited posts show "Edited" next to the time.

---

## 6. RLS policies — copy exactly

```sql
alter table campuses enable row level security;
alter table profiles enable row level security;
alter table device_fingerprints enable row level security;
alter table verification_submissions enable row level security;
alter table posts enable row level security;
alter table post_likes enable row level security;
alter table comments enable row level security;
alter table saved_posts enable row level security;
alter table conversations enable row level security;
alter table conversation_members enable row level security;
alter table message_requests enable row level security;
alter table messages enable row level security;
alter table social_links enable row level security;
alter table blocks enable row level security;
alter table reports enable row level security;
alter table moderation_actions enable row level security;
alter table audit_log enable row level security;
alter table handovers enable row level security;
alter table notifications enable row level security;

create policy campuses_read on campuses
  for select to authenticated using (true);

create policy profiles_read on profiles
  for select to authenticated using (status <> 'deleted');
create policy profiles_insert_own on profiles
  for insert to authenticated with check (id = auth.uid());
create policy profiles_update_own on profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy fp_insert_own on device_fingerprints
  for insert to authenticated with check (user_id = auth.uid());
create policy fp_read_own on device_fingerprints
  for select to authenticated using (user_id = auth.uid());

create policy vs_insert_own on verification_submissions
  for insert to authenticated with check (user_id = auth.uid());
create policy vs_read_own on verification_submissions
  for select to authenticated using (user_id = auth.uid());

create policy posts_read on posts
  for select to authenticated using (status = 'published' or author_id = auth.uid());
create policy posts_insert_own on posts
  for insert to authenticated with check (author_id = auth.uid() and status = 'published');
create policy posts_update_own on posts
  for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());

create policy likes_read on post_likes
  for select to authenticated using (true);
create policy likes_write_own on post_likes
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy comments_read on comments
  for select to authenticated using (status = 'published' or author_id = auth.uid());
create policy comments_insert_own on comments
  for insert to authenticated with check (author_id = auth.uid() and status = 'published');
create policy comments_delete_own on comments
  for delete to authenticated using (author_id = auth.uid());

create policy saves_own on saved_posts
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy conv_read on conversations
  for select to authenticated using (exists (
    select 1 from conversation_members cm
    where cm.conversation_id = conversations.id and cm.user_id = auth.uid()
  ));

create policy cm_read on conversation_members
  for select to authenticated using (user_id = auth.uid());

create policy mr_read on message_requests
  for select to authenticated using (from_user_id = auth.uid() or to_user_id = auth.uid());
create policy mr_insert_own on message_requests
  for insert to authenticated with check (from_user_id = auth.uid() and status = 'pending');
create policy mr_update_recipient on message_requests
  for update to authenticated using (to_user_id = auth.uid())
  with check (to_user_id = auth.uid() and status in ('accepted','declined'));

create policy msg_read on messages
  for select to authenticated using (exists (
    select 1 from conversation_members cm
    where cm.conversation_id = messages.conversation_id and cm.user_id = auth.uid()
  ));
create policy msg_insert on messages
  for insert to authenticated with check (sender_id = auth.uid() and exists (
    select 1 from conversation_members cm
    where cm.conversation_id = messages.conversation_id and cm.user_id = auth.uid()
  ));

create policy socials_read on social_links
  for select to authenticated using (
    user_id = auth.uid()
    or visibility = 'everyone'
    or (visibility = 'request_accepted' and exists (
      select 1 from message_requests r
      where r.status = 'accepted'
        and ((r.from_user_id = auth.uid() and r.to_user_id = social_links.user_id)
          or (r.to_user_id = auth.uid() and r.from_user_id = social_links.user_id))
    ))
  );
create policy socials_own on social_links
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy blocks_own on blocks
  for all to authenticated using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

create policy reports_insert_own on reports
  for insert to authenticated with check (reporter_id = auth.uid() or reporter_id is null);
create policy reports_read_own on reports
  for select to authenticated using (reporter_id = auth.uid());

create policy handovers_read on handovers
  for select to authenticated using (buyer_id = auth.uid() or seller_id = auth.uid());
create policy handovers_insert_buyer on handovers
  for insert to authenticated with check (buyer_id = auth.uid());
create policy handovers_confirm_seller on handovers
  for update to authenticated using (seller_id = auth.uid() and confirmed_at is null)
  with check (confirmed_at is not null and confirmed_by = auth.uid());

create policy notif_read_own on notifications
  for select to authenticated using (user_id = auth.uid());
create policy notif_update_own on notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
```

`moderation_actions` and `audit_log` intentionally have no policies. Only service-role code (admin API routes) can write to them.

---

## 7. Guard functions & triggers

```sql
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
```

---

## 8. Design system — the SlydThru visual language

Do not look like an AI-generated app. Do not use Inter. Do not use shadows (except the Sell FAB). Do not use rounded-2xl.

### Fonts (app/layout.tsx)

```tsx
import { Bricolage_Grotesque, Gabarito, Space_Mono } from 'next/font/google';

const bricolage = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-bricolage', display: 'swap' });
const gabarito = Gabarito({ subsets: ['latin'], variable: '--font-gabarito', display: 'swap' });
const spaceMono = Space_Mono({ subsets: ['latin'], weight: ['400','700'], variable: '--font-space-mono', display: 'swap' });
```

| Font | Use |
|---|---|
| Bricolage Grotesque | Display only: wordmark, screen titles, post titles, section headers. Never below 20px. |
| Gabarito | Everything else: body, buttons, labels, tab bar, inputs, chips |
| Space Mono | Prices, handover codes, timestamps — short runs only |

### Tokens (app/globals.css, Tailwind v4)

```css
@import "tailwindcss";

@theme {
  --font-display: var(--font-bricolage), ui-serif, Georgia, serif;
  --font-sans:    var(--font-gabarito), ui-sans-serif, system-ui, sans-serif;
  --font-mono:    var(--font-space-mono), ui-monospace, monospace;

  --color-paper:       #F6F1E7;
  --color-ink:         #1C1917;
  --color-ink-soft:    #57534E;
  --color-accent:      #E85D3F;
  --color-accent-soft: #F2C6B5;
  --color-indigo:      #312E81;

  --radius-sm:   8px;
  --radius:      12px;
  --radius-pill: 999px;
}
```

### Design rules (non-negotiable)

| Rule | Detail |
|---|---|
| Primary buttons are dark | `bg-ink text-paper`, hover `bg-ink/90` |
| Accent orange is a rubber stamp | Price tags, active filter, Sell FAB, notification dots. One accent moment per screen, maximum |
| Border, not shadow | `border border-ink/10` on cards, buttons, inputs. Exception: Sell FAB uses `shadow-[0_8px_20px_-6px_rgb(232_93_63_/_0.5)]` |
| Radii | Cards 12px, chips + inputs 8px, buttons 999px (pill), price tags 999px |
| No gradients, no glassmorphism, no neon | Solid colors only |
| Emoji only in user content | Never in UI copy |
| Indigo #312E81 is links and info only | Never as a button background |

### Signature components (build these first, use everywhere)

`components/ui/PriceTag.tsx` — the perforation-dot price chip

```tsx
export function PriceTag({ price, size = 'md' }: { price: number; size?: 'sm'|'md'|'lg' }) {
  // Orange outline (border-accent/40) + faint orange fill (bg-accent/[0.06])
  // + small orange dot on left (w-1.5 h-1.5 rounded-full bg-accent)
  // + mono price text: `GH₵ {price.toLocaleString()}`
  // + rounded-pill, gap-2, text sizes by `size` prop
}
```

`components/ui/SectionHeader.tsx` — display heading + dashed rule + optional sub

```tsx
// <h2 className="font-display font-extrabold text-[28px] tracking-tight">
// Below: dashed rule in accent/50 spanning full width with sub text in uppercase tracking-[0.1em] text-ink-soft centered
```

`components/ui/Button.tsx` — variants: primary | accent | outline | ghost | disabled; sizes: sm | md | lg
- primary = `bg-ink text-paper`
- accent = `bg-accent text-paper`
- outline = `border border-ink/20 text-ink`
- ghost = `text-ink hover:bg-ink/[0.06]`
- disabled = `bg-ink/20 text-paper cursor-not-allowed`
- All rounded-pill

`components/ui/SegmentedControl.tsx` — pill container (`bg-ink/[0.05] rounded-pill p-1`) with dark-active segment (`bg-ink text-paper`)

`components/ui/SearchBar.tsx` — input with Scan button inside, right-aligned, dark pill. Placeholder: "Search pieces, services, sellers". Scan button uses ScanLine Lucide icon at `strokeWidth={2.4}`.

`components/layout/TabBar.tsx` — 5 tabs with raised Sell FAB floating at `-top-5`, `w-14 h-14 rounded-full bg-accent shadow-[0_8px_20px_-6px_rgb(232_93_63_/_0.5)]`. Tabs: Home, Explore, Sell (FAB), Chats, Profile. Icons: Home, Search, Plus, MessageCircle, User from Lucide. Active tab uses `strokeWidth={2.4}`, inactive `strokeWidth={1.8}`.

`components/feed/PostCard.tsx` — header (avatar, name, category·campus) + square media + display title + PriceTag + meta + footer with like (accent fill when active) + "Message seller" (dark pill button) + save (Bookmark)

`components/messages/RequestCard.tsx` — full-screen or inline with avatar, name, campus·member-since, "About: [product]" chip (accent border), Accept (dark) / Decline (outline) buttons

`components/safety/ReportSheet.tsx` — bottom sheet with reason options:
- Scam or didn't deliver
- Impersonation
- Counterfeit
- Nudity
- Harassment
- Spam
- Wrong category
- Other

`components/loading/Placeholders.tsx` — loading placeholders (decided by the user, 2026-12-21): grey shapes (`bg-ink/[0.07]`, border not shadow) in the shape of the page, used by each main page's `loading.tsx` (Home, Explore, Chats, a chat, Notifications, Looking for, Add friends, profiles, a post, Alerts, Settings). No text but a screen-reader label ("Loading chats"); pulse only with `motion-safe`. Home lives in the `(home)` route group so its placeholder shows only on `/`

`components/trust/TierBadge.tsx` — small chip. Never a checkmark.
- Tier 0: no badge shown
- Tier 1: text "Seller confirmed" (renamed from "Student confirmed" by the user, 2026-12-17)
- Tier 2: text "N handovers"

### Voice — SlydThru microcopy

| Not this | This |
|---|---|
| "Welcome back! 👋" | "Good morning. 3 new requests, 2 need a reply." |
| "Nothing here yet! ✨" | "No printing sellers yet. We're inviting 20 this week." |
| "Post created successfully!" | "Posted. 2 more today." |
| "Error: request failed" | "Couldn't send that. Check your connection and try again." |
| "Are you sure?" | "Block Nana? You won't see each other's posts or messages." |

Rules: specific over vague, brief over verbose, no cheer, no exclamation marks, no emoji in UI copy.

---

## 9. Pages — full specification

### `/` — Home feed (authenticated)
- Header: wordmark `SlydThru .` (Bricolage, black, orange dot), bell (notifications, accent badge with the unread count, max "9+") and heart icon (saves) on right
- SegmentedControl: Fresh | Friends | Popular | Near me — Fresh = newest, Friends = people you've added, newest first (migration 26, decided by the user 2026-12-20; someone adding you doesn't put their posts here), Popular = most liked last 7 days, Near me = same campus
- Friends empty state: "No posts from people you've added yet. Find people to add →" with link to `/add`
- SearchBar (navigates to `/explore?q=`)
- Two small chips under it (decided by the user 2026-12-21, so the feed stays the main thing): "Looking for" → `/wanted`, "Noticeboard" → `/board`
- Info line (only if user has an active handover): ★ At a handover? Scan the buyer's code to confirm.
- SectionHeader "New on campus" / "posted in the last 3 days"
- PostCard list (infinite scroll, 20 per page)
- Pull-to-refresh
- Empty state: "No posts yet. Be the first to post. →" with link to `/create`

### `/notifications` (migration 25, decided by the user 2026-12-20)
- Newest first, 50 at most. Opening the page marks them all read; unread ones show an accent dot on that visit
- From people (written by database triggers, never by clients): likes on your post (one unread line per post: "Ama and 3 others liked …"), comments on your post, adds and adds back, accepted message requests, confirmed handovers
- From SlydThru: moderation warnings, ID review results, chats about to expire, re-verification reminders
- Not here: new messages and requests (Chats counts those). Nothing from or to people blocked either way; rows from closed accounts are hidden
- Empty: "Nothing yet. Likes, comments and adds show up here."
- Push (decided by the user, 2026-12-21), for people who turned it on in Chats: besides messages, requests, adds, handovers and ID review, these bell lines also buzz the phone: saved-search alerts, price drops, reviews, comments (at most one push per post every 30 minutes) and likes (only when a like starts a new unread line). A push is sent only for a bell row the database just wrote, so blocks and every limit above carry over. Never message or comment text in a push

### `/explore`
- Sticky search input (full-width)
- Category chips row (Thrift, Food, Printing, Hair, Tech, Services, Other) — active chip = accent bg
- Campus filter chip (dropdown)
- Grid of results (2 col mobile, 3 col desktop) — compact card with thumbnail + title + PriceTag + seller name
- Posts | People segments (2026-12-17). People: list of matching students (avatar, display name, `@username`, campus, tier badge) linking to `/profile/[id]`. A query starting with `@` opens People.

### `/create` (Tier 1 only)
- If Tier 0: "To start selling, verify with your student ID →" (link to `/verify`)
- Image picker (1–4 images, camera or gallery), each scanned for nudity before upload
- Title (max 80 chars, counter)
- Price in GH₵ (numeric input, mono display)
- Category (select from allowed list)
- Campus (defaults to user's)
- Body (max 500 chars, counter)
- Post button (primary, full-width)
- Shows "Posts remaining today: N" from a server check

### `/wanted` — Looking for (migration 27, decided by the user 2026-12-20)
- "Looking for" requests: "Need a scientific calculator, under GH₵ 100". Stored as posts with `kind = 'wanted'`; `price_ghs` is the budget ("Budget up to GH₵ 100" / "Budget open", mono ink, never the orange PriceTag)
- Anyone active can post one once their 24h new-account wait is over (no student ID needed; selling still needs Tier 1). 0 to 2 photos, through the §10 pipeline. 3 requests a day, counted apart from posts for sale
- Their own section only: never in Home's feed, Explore or profile grids. Home links to it with a small "Looking for" chip under the search bar; `/wanted` lists open ones newest first, All campuses | My campus
- "I have this" sends a message request about the request. The author marks it Still looking | Found; found ones leave the list and take no new requests
- `/wanted/new`: "Ask for something" form (the `/create` fields with Budget, optional photos)

### `/board` — noticeboard and lost and found (migration 31, decided by the user 2026-12-21)
- Posts with `kind` 'lost', 'found' or 'notice': no price (`posts_board_no_price`), category always Other, 0 to 2 photos through the §10 pipeline
- Anyone active can post once their 24h new-account wait is over (no student ID). 3 board posts a day across the three kinds, counted apart from selling and "Looking for"
- Its own section only: never in Home's feed, Explore, profile grids or alerts. Home links to it with a small "Noticeboard" chip under the search bar. `/board` lists open posts from the last 14 days, newest first (`board_page`): All | Lost | Found | Notices, All campuses | My campus
- Buttons send a message request: "I found this" (lost), "This is mine" (found), "Message" (notice). The author marks Still open | Returned (lost, found) or Open | Closed (notice); closed posts leave the board and take no new requests
- Found form warns: no photos of ID cards, bank cards or phone screens; first name only; say where you'll hand it in. Reports remove posts that break this
- No handovers on board posts (trigger `handovers_board_guard`): a return isn't a sale and mustn't add to "N handovers"
- `/board/new`: "Post a notice" with Lost | Found | Notice, title, campus, description, photos

### `/posts/[id]` and `/posts/[id]/edit` (migration 24)
- Your own post: For sale | Reserved | Sold control and an "Edit post" link. Sold hides "Message seller" everywhere
- `/posts/[id]/edit`: the `/create` fields without photos. Anyone but the author gets a 404

### `/verify` (Tier 0 → Tier 1)
- Explain: "Upload a student ID or enrollment letter. We'll review it, then delete the file within 24 hours. We never share it."
- File picker (uploads to private bucket `verification-docs`)
- Submit button
- Status view: pending / approved / rejected with reason

### `/chats`
- Add friends icon (UserPlus) top right of the header, with an accent badge counting people who added you and you haven't added back (max "9+", only you see it). Opens `/add`. The Chats tab badge counts them too, with unread chats and pending requests
- Two segments at top: Requests (pending) | Chats
- Requests list: RequestCard inline (avatar, name, preview, "About: …", accept/decline as compact chips)
- Chats list: avatar, name, last message snippet, time, unread badge (max "9+")
- Pull-to-refresh

### `/add` — Add friends
- Back to `/chats`, SearchBar for people (`/explore?tab=people`)
- "Added you": people who added you and you haven't added back, each with Add back (then Message once friends)
- "People you may know" (`suggest_people`, migration 22): people with 3+ mutual friends (shown as "N mutual friends", most first), then people on your campus (newest first). Never yourself, anyone already added either way, inactive or blocked accounts. Each with Add
- Empty: "No one to suggest yet. Search for friends by username above."

### `/chats/[id]` — conversation
- Header: back, avatar, name, ⋯ menu (Report, Block, Mute)
- Pinned chip at top (if `conversation.post_id`): About: [title] · GH₵ [price] linking back to the post
- Permanent banner below header: "Never pay before you see the item. Meet on campus. SlydThru can't refund money sent outside the app." Friends (both added) chatting with no post see instead: "Chat between friends. If you buy or sell anything, see it before you pay. Use ⋯ to report or block." (decided by the user, 2026-12-17)
- Message list (reverse scroll, newest at bottom)
- Message input: text, image attach (24h auto-delete), send
- Chat basics (migration 29, decided by the user 2026-12-21): reply to a message (migration 19); emoji reactions from a fixed six (👍 ❤️ 😂 😮 🙏 ✅, one per person per message, via `react_to_message`); "Seen 14:32" under your newest message once the other person has read past it (`chat_seen`, always on); "Ama is typing…" kept a few seconds in Redis, never in the database. The open chat checks every 3 seconds. The session cookie stays httpOnly, so there's no live Supabase connection from the browser and the CSP is unchanged
- If the user's `can_send_messages_after > now()`: banner "You can send messages in Xh" and disabled input

### `/chats/new?post=ID` — send a message request
- Full-screen: seller avatar, name, campus, member-since, the post they're messaging about
- Textarea: "Why are you reaching out?" (optional, max 200)
- Send request button
- On success: "Request sent. They'll see it in their Requests."

### `/profile`
- Own profile: avatar, name, `@username`, campus, bio, tier badge
- Profile photo: Add / Change / Remove photo (migration 23, decided by the user 2026-12-20). Re-encoded to 512px in the browser, then the §10 pipeline (magic bytes, EXIF strip, nudity scan) in `/api/profile/avatar`. If the scan errors, the photo is refused, never shown. Stored in the public `avatars` bucket; only server code sets `avatar_path` (people can only remove theirs). 10 changes a day. Shown wherever a person appears, letter fallback otherwise
- Saved posts section (grid)
- Social links section: 5 rows (WhatsApp, Instagram, Snapchat, TikTok, X), each with URL input + visibility selector (Nobody / After request / Everyone), default Nobody
- Settings link
- Log out

### `/profile/[id]` — other user's profile
- Avatar, name, `@username`, campus, member-since, tier badge, confirmed-handover count (if Tier 2)
- Post grid
- Social links: hidden unless visibility allows AND (user is owner OR an accepted request exists between viewer and this user) — enforced by RLS
- Add button: Add / Add back / Added / Friends (tap Added or Friends to remove, with a confirm). Message opens your chat when you're friends, otherwise a request about their newest post
- Report/block ⋯

### `/profile/settings`
- Username — change your `@username` (once every 30 days; shows when you can next change it)
- Biometric sign-in — enable/disable passkeys. Label: "Sign in with Face ID / fingerprint"
- Two-factor authentication — TOTP setup (mandatory for admin accounts)
- Active sessions — device list, "Log out all devices"
- Privacy — who can message me (informational in MVP — 24h cooldown not configurable)
- Delete my account — 30-day grace, "Type DELETE to confirm"
- Download my data — zipped JSON
- Terms of Service, Privacy Policy links

### `/handover/new?post=ID` — buyer side
- Confirm the seller and post
- Generate QR (encodes raw token, expires in 15 min)
- Show QR full-screen with "Show this to the seller when you receive the item"
- Regenerate button
- Offline fallback: 6-digit code shown below

### `/handover/scan` — seller side
- Camera permission → QR scanner
- Or "Enter code manually" (6 digits)
- On valid scan: "Handover confirmed at [time]" + option to report an issue within 24h

### Alerts — saved searches and price drops (migration 30, decided by the user 2026-12-21)
- Explore: "Get alerts for this search" under the filters when there's a search (up to 3 words) or a category. Saves keywords, category and campus. 5 alerts each, managed in `/profile/alerts` (link next to Settings on `/profile`)
- A new item for sale matching an alert puts "New in Printing at KNUST: [title]." in notifications. At most one new line per alert every 6 hours; more matches add to it ("3 new in …"). Never for your own posts, blocked people or "Looking for" requests
- Alerts pause after 60 days without reading notifications; `/profile/alerts` turns them back on
- Price drops: people who saved a post hear "Price dropped: [title], now GH₵ 100 (was GH₵ 120)." only when it goes below its lowest price so far, once a day per post, never for sold posts. `lowest_price` and `price_drop_notified_at` are set by the database only
- Also sent as push (see /notifications). "Download my data" includes your alerts

### Reviews after a handover (migration 28, decided by the user 2026-12-21)
- Only the buyer and seller of a confirmed handover can review each other: 1–5 stars and one optional line (140 characters, no links or phone numbers), once each, within 14 days. Written only through `submit_review`; no edits
- Blind: neither sees the other's review until both are in or the 14 days end
- On `/handover/[id]` (the receipt). Notifications: "confirmed your handover… Leave a review", "reviewed your handover. Write yours to see theirs", "reviewed you too"
- Profiles: "★ 4.8 · 12 reviews" next to the tier badge (an average from 3 reviewers up, otherwise just the count) and a Reviews section with the newest 10. The average counts each reviewer's newest review only, so swapped handovers between two accounts can't stack ratings. Reviews from blocked people or closed accounts don't show
- Reviews can be reported (`target_type = 'review'`); admins hide or restore them. "Download my data" includes reviews you wrote

### App extras (mobile app, decided by the user 2026-12-25)
- First launch, signed out: a 3-page intro (what SlydThru is, the QR handover receipt, safety: see it before you pay, meet on campus), then sign-in. Skip on every page; shown once per phone
- Explore: the last 5 searches as chips while nothing is searched, with Clear. Kept on the phone only, never sent
- Sell, Looking for and the board: the text of an unfinished post is kept on the phone (not photos) and restored with "Start over". Cleared once posted
- Searches and drafts are wiped at sign-out
- Message requests: tappable starters ("Is this still available?", "Can we meet on campus?", "Is the price negotiable?", "Can I see it before I pay?")
- A thin "You're offline" bar while the phone has no connection
- Every cold start: a ~1s launch mark while the account loads (the wordmark rises in, the orange dot stamps down, a dashed accent rule prints across), then the right screen. No wait beyond that; still and instant with Reduce Motion. The native splash is plain paper so it flows into it
- A light vibration on like, save, sending a message or request, posting, and a confirmed handover (the one exception to §15's "no micro-interactions")

### `/admin` (role-gated, TOTP required)
- `/admin/reports` — table (id, type, reason, priority, age, status), filter by status + reason, sorted by priority then age. Row → `/admin/reports/[id]`
- `/admin/reports/[id]` — evidence, actions (hide post, warn, mute, suspend, ban), resolution notes, all logged to `moderation_actions` and `audit_log`
- `/admin/tier1` — pending verification submissions (image preview from signed URL), Approve/Reject buttons, both delete the storage file immediately and set `delete_after = now`
- `/admin/audit` — read-only log of moderation actions
- Every admin action requires the acting admin's session, is logged, and requires confirmation

### `/style` (dev only — `NODE_ENV !== 'production'` or protected)
- Renders every component in every state
- Colors, fonts, buttons, price tags, chips, cards, request card, voice examples
- Reference screen: mini Home page rendered with real components
- This page is the only design reference. Never add a second one.

---

## 10. Security requirements (implementation checklist)

Every item is a hard requirement. Add a comment `// SECURITY: <rule>` in code where enforced.

- [ ] **Auth required:** every API route and Server Action resolves `auth.uid()` first
- [ ] **RLS everywhere:** every table has RLS enabled and policies; verify with `select * from pg_tables where schemaname='public' and rowsecurity=false` returns nothing
- [ ] **Ownership checks:** any resource write (post edit, message send, request accept) verifies `auth.uid()` matches the owner server-side — never trust client IDs
- [ ] **Rate limits (Upstash):**
  - Signup: 5 per IP per hour
  - Login: 10 per IP per hour
  - Message requests: 20 per user per day
  - Messages: 100 per user per hour
  - Posts: 3 per user per 24h (also enforced by DB trigger)
  - Report submits: 10 per user per day
- [ ] **Turnstile:** required on signup and login, verified server-side
- [ ] **Email:** disposable domain blocklist on signup
- [ ] **Cooldown:** 24h new-account message cooldown, enforced by DB trigger
- [ ] **Fingerprint:** collect on signup, check via RPC, flag on 3+ — never auto-ban
- [ ] **Media pipeline:** on upload, check magic bytes → scan via Sightengine → strip EXIF → store in private bucket → serve via signed URL (5 min)
- [ ] **Image scanning fail-closed:** if Sightengine errors, hold the upload in a `pending_review` bucket; do not publish
- [ ] **Passkeys:** Supabase Passkeys enabled; RP ID = production domain; UI label is "Biometric sign-in", never "Verified"
- [ ] **2FA:** TOTP available to all users; mandatory for `role='admin'`
- [ ] **Session:** httpOnly cookies, Secure, SameSite=Lax; short access token, rotating refresh; "log out all devices" revokes all sessions
- [ ] **Password / OTP:** email OTP via Supabase; if passwords are added later, min 12 chars + breached-password check (k-anonymity API)
- [ ] **CSRF:** SameSite cookies + Next.js Server Actions (built-in protection); state-changing API routes require Origin header match
- [ ] **SQL injection:** parameterized queries only (Supabase client does this); never concatenate SQL
- [ ] **XSS:** no `dangerouslySetInnerHTML` on user content; React escapes by default; strict CSP header
- [ ] **CSP:** (`blob:` in img-src approved 2026-12-07, for /create photo previews) `default-src 'self'; img-src 'self' data: blob: https://*.supabase.co; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; connect-src 'self' https://*.supabase.co https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com;`
- [ ] **IDOR:** every read and write checks ownership server-side in addition to RLS
- [ ] **SSRF:** never fetch user-supplied URLs server-side; link previews use a fixed vendor or none
- [ ] **Link blocking in messages:** block `wa.me`, `t.me`, `bit.ly`, `http://`, `https://`, phone patterns (`+233...`, `0XXXXXXXXX`) in messages during first 24h after signup
- [ ] **No logging** of message bodies, OTPs, tokens, or PII — verify logger config before prod
- [ ] **Secrets:** `.env.local` only; service-role key never in client; run `git log -p | grep -i service_role` before pushing to public
- [ ] **Storage:** `chat-media` and `verification-docs` buckets are private; `avatars` and `post-media` can be public (nudity-scanned first)
- [ ] **Handover QR:** tokens are random 24-byte, hashed SHA-256 at rest, 15-min expiry, single-use. Never log raw tokens.
- [ ] **Sentry:** configured, alerting to admin email, no PII in breadcrumbs
- [ ] **Backups:** Supabase daily backups enabled; test one restore before launch

---

## 11. Background jobs (Supabase pg_cron)

Run every 15 minutes:

```sql
-- 1. Delete expired chat media (files in storage + DB references)
--    select path from messages where media_expires_at < now() and media_path is not null
--    delete from storage.objects
--    update messages set media_path = null, media_expires_at = null

-- 2. Purge messages older than 90 days (skip messages with legal_hold via reports)
--    Notify users 7 days before deletion (insert into notifications)

-- 3. Delete verification documents where delete_after < now()
--    Delete from storage; update verification_submissions set document_path = null

-- 4. Expire pending message requests older than 14 days

-- 5. Expire handover tokens where expires_at < now() and confirmed_at is null
```

Run daily at 9am GMT:

```sql
-- Send re-verification nags at 365 days (log only — no tier downgrade in MVP)
-- Purge notifications older than 90 days
```

---

## 12. Build order

**Week 1 (14 hrs):**
1. Project setup, fonts, tokens, `/style` page (render at least one of each component)
2. Supabase project: run §5 + §6 + §7, enable Passkeys
3. Auth flow: email OTP + Turnstile + disposable-email check
4. Onboarding: display name, `@username`, campus, DOB (18+), fingerprint collection
5. Profile row created, cooldown active
6. Create post (Tier 1 gate, image upload + EXIF strip + moderation, 3/day)
7. Home feed: list posts, pull to refresh
8. Like, save, comment
9. Message request → accept RPC → conversation → send
10. Block + report (UI + DB)
11. Deploy

**Week 2:**
- `/explore` (search + category + campus filter)
- `/admin/reports` (queue, hide, warn, mute, suspend, ban, audit log)
- `/verify` (Tier 1 submission + admin review in `/admin/tier1`)
- Retention cron jobs
- Push notifications (service worker, web push API)
- Privacy policy + ToS pages
- Delete account + download my data

**Week 3:**
- QR handover full flow
- Tier 2 reputation badge (derived from handovers count)
- Error tracking (Sentry), uptime monitoring
- Closed beta: 30–50 users, personally invite 20 sellers

**Week 4+:**
- Polish, bug fixes, campus 2 rollout (only after campus 1 queue is under control)

---

## 13. What to ask before building anything new

If a requirement isn't in this document, ask the user:
1. Does it fit the "no dating, no payments, no location" constraints?
2. Which existing pattern in `/style` does it extend?
3. What does the security plan say, and is a new policy needed?

If the answer to any is unclear, don't build. Ask first.

---

## 14. Testing (before shipping to users)

Minimum checks before launch:

- [ ] Sign up with a disposable email → rejected
- [ ] Sign up with a normal email → OTP arrives → session active
- [ ] Two accounts from the same browser → third account is flagged, admin sees report, third user is suspended
- [ ] Tier 0 user tries to create a post → blocked with "verify" prompt
- [ ] Tier 1 user creates 4 posts → 4th is rejected
- [ ] New user tries to send message request immediately → blocked by cooldown
- [ ] Message request → accept → both users can see and send messages
- [ ] User A blocks User B → neither sees the other's posts, neither can message
- [ ] User A reports a post 3 times (from 3 different accounts) → post auto-hidden, admin sees report
- [ ] User tries to modify their own tier via client → trigger rejects
- [ ] User tries to read another user's messages via Supabase client → RLS returns empty
- [ ] User tries to modify another user's post via Supabase client → RLS returns error
- [ ] Handover QR generated → seller scans → confirmed → both see confirmation
- [ ] QR re-scan → rejected (single-use)
- [ ] QR after 16 min → expired
- [ ] Handover code via manual entry → works same as QR
- [ ] Chat media → disappears after 24h
- [ ] Messages older than 90 days → purged, user was notified 7 days before
- [ ] Passkey registered on localhost → NOT portable to production (document this)
- [ ] Send a message with wa.me/123 in first 24h → blocked
- [ ] Report nudity on a post → post hidden, image flagged
- [ ] `/style` page loads all components without errors
- [ ] No service_role key in browser bundle (`grep -r "service_role" .next/`)
- [ ] No console.log of message bodies in production build
- [ ] CSP header present on all responses
- [ ] 404 and 500 pages show SlydThru branding, not Next.js defaults

---

## 15. Ongoing principles

- **Reuse over invention.** Every new screen starts by copying a section from `/style`. Only invent when no existing pattern fits — and when you do, add it to `/style` the same day.
- **Security over convenience.** When in doubt, deny by default. RLS is the floor, not the ceiling.
- **Boring over clever.** No feature flags, no A/B tests, no micro-interactions that cost build time. Ship the safe thing.
- **Specific over generic.** Every piece of copy, every color, every font weight should have a reason you can say out loud.
- **Small over big.** One feature, one pull request, one review by the admin (you). Not multiple features on one branch.

**End of specification.**
