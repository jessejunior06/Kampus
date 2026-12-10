-- Migration 15: profile pages (§9 /profile, /profile/[id]).
--
-- social_links is written straight through the Supabase client (socials_own
-- policy), so the API's link check alone isn't enough: someone could store
-- "javascript:..." or a lookalike site and every viewer would get that link.
-- SECURITY: the same rule as src/lib/profile/socials.ts — https, the platform's
-- own host followed by a slash, no spaces, at most 200 characters.

-- Rows saved before this check (there was no editor yet) that break it are removed.
delete from social_links where not (
  char_length(url) <= 200 and url !~ '\s' and case platform
    when 'whatsapp'  then url ~ '^https://(wa\.me|api\.whatsapp\.com)/.'
    when 'instagram' then url ~ '^https://(www\.)?instagram\.com/.'
    when 'snapchat'  then url ~ '^https://(www\.)?snapchat\.com/.'
    when 'tiktok'    then url ~ '^https://(www\.)?tiktok\.com/.'
    when 'x'         then url ~ '^https://(www\.)?(x|twitter)\.com/.'
    else false end
);

alter table social_links add constraint social_links_url_ok check (
  char_length(url) <= 200 and url !~ '\s' and case platform
    when 'whatsapp'  then url ~ '^https://(wa\.me|api\.whatsapp\.com)/.'
    when 'instagram' then url ~ '^https://(www\.)?instagram\.com/.'
    when 'snapchat'  then url ~ '^https://(www\.)?snapchat\.com/.'
    when 'tiktok'    then url ~ '^https://(www\.)?tiktok\.com/.'
    when 'x'         then url ~ '^https://(www\.)?(x|twitter)\.com/.'
    else false end
);
