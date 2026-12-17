-- Migration 20: usernames and people search (CLAUDE.md §5 "Additions — usernames",
-- decided by the user on 2026-12-17: Kampus is a marketplace + feed + social network).
--
-- Every student gets a unique @username so people can find each other. New accounts
-- pick one at onboarding; accounts made before this are asked once (username is null
-- until then). The app checks the same rules (src/lib/profile/username.ts); these are
-- the floor if the API is bypassed — students can update their own row (profiles_update_own).

alter table profiles
  add column username text,
  add column username_changed_at timestamptz;

-- SECURITY: input validation. 3–20 characters of a–z, 0–9, '.', '_', starting and ending
-- with a letter or digit, no '..'. No phone numbers (§0 no phone collection) or contact
-- links (§10) hidden in a name, and no names that could pass for Kampus staff or a page.
alter table profiles add constraint profiles_username_ok check (
  username is null or (
    username ~ '^[a-z0-9][a-z0-9._]{1,18}[a-z0-9]$'
    and username !~ '\.\.'
    and username !~ '[0-9]{9}'
    and not private.has_contact_link(username)
    and username <> all (array[
      'admin', 'administrator', 'kampus', 'support', 'help', 'moderator', 'mod', 'official',
      'security', 'staff', 'team', 'system', 'root', 'null', 'undefined', 'me', 'settings',
      'explore', 'chats', 'profile', 'create', 'verify', 'handover', 'login', 'onboarding', 'api'
    ])
  )
);

-- One name per account, across every status: a suspended or deleting account keeps its
-- name, so nobody can take it over to impersonate them.
create unique index profiles_username_idx on profiles (username);

-- SECURITY: the 30-day rule. username_changed_at is set by the database, never by a user:
-- a user's own edit to it is ignored. Service-role code (no auth.uid()) is not limited.
create or replace function private.guard_username()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.username_changed_at := case when new.username is null then null else now() end;
    return new;
  end if;

  if new.username is distinct from old.username then
    if new.username is null and auth.uid() is not null then
      raise exception 'username can''t be removed';
    end if;
    if auth.uid() = old.id and old.username is not null
       and old.username_changed_at > now() - interval '30 days' then
      raise exception 'username can be changed once every 30 days';
    end if;
    new.username_changed_at := now();
  elsif auth.uid() is not null then
    new.username_changed_at := old.username_changed_at;
  end if;
  return new;
end;
$$;

create trigger profiles_username_guard before insert or update on profiles
  for each row execute function private.guard_username();

-- People search (§9 /explore, People). SECURITY INVOKER: runs as the signed-in user, so
-- profiles_read RLS still applies. Active accounts only, never yourself, never anyone
-- blocked either way.
--
-- A leading @ is ignored and matching is case-insensitive. A person matches if their
-- username starts with the query, or every word of the query starts a word of their
-- display name. % and _ are matched literally. Exact username first, then username
-- matches, then name matches.
create or replace function public.search_people(p_query text, p_offset int default 0, p_limit int default 20)
returns table (id uuid, username text, display_name text, avatar_path text, tier smallint, campus_name text)
language plpgsql stable security invoker set search_path = public as $$
#variable_conflict use_column
declare
  q text := lower(regexp_replace(btrim(coalesce(p_query, '')), '^@', ''));
  q_like text;
  words text[];
begin
  if q = '' or auth.uid() is null then return; end if;
  q := left(q, 60);
  q_like := replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_');

  -- At most 8 words, each escaped for LIKE (backslash first, then % and _).
  select coalesce(array_agg(replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_')), '{}')
    into words
    from (select w from regexp_split_to_table(q, '\s+') as w where w <> '' limit 8) s;

  return query
    select p.id, p.username, p.display_name, p.avatar_path, p.tier, c.name
    from profiles p
    left join campuses c on c.id = p.campus_id
    where p.status = 'active'
      and p.id <> auth.uid()
      and not private.is_blocked_between(auth.uid(), p.id)
      and (
        p.username like q_like || '%'
        or not exists (
          select 1 from unnest(words) as w
          where ' ' || p.display_name_lower not like '% ' || w || '%'
        )
      )
    order by
      case when p.username = q then 0 when p.username like q_like || '%' then 1 else 2 end,
      p.display_name_lower, p.id
    limit least(greatest(coalesce(p_limit, 20), 1), 50)
    offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

revoke all on function public.search_people(text, int, int) from public, anon;
grant execute on function public.search_people(text, int, int) to authenticated;
