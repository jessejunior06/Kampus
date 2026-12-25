-- SlydThru: the app's new name (decided by the user, 2026-12-25). Reserves the new name and
-- its common misspellings as usernames, so nobody can pass for the app's own account.
-- 'kampus' stays reserved: the old name could still be used to impersonate staff.
--
-- SECURITY: input validation. Same rules as migration 20's profiles_username_ok, with three
-- more reserved names. If an account already holds one of them, adding the check fails and
-- nothing changes; rename that account first (service role), then run this again.
alter table profiles drop constraint profiles_username_ok;
alter table profiles add constraint profiles_username_ok check (
  username is null or (
    username ~ '^[a-z0-9][a-z0-9._]{1,18}[a-z0-9]$'
    and username !~ '\.\.'
    and username !~ '[0-9]{9}'
    and not private.has_contact_link(username)
    and username <> all (array[
      'admin', 'administrator', 'kampus', 'slydthru', 'slydethru', 'slidethru',
      'support', 'help', 'moderator', 'mod', 'official',
      'security', 'staff', 'team', 'system', 'root', 'null', 'undefined', 'me', 'settings',
      'explore', 'chats', 'profile', 'create', 'verify', 'handover', 'login', 'onboarding', 'api'
    ])
  )
);
