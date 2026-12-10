-- Profile bios (§9 /profile). Students edit their own through profiles_update_own (§6);
-- the API checks the same rules (src/lib/profile/bio.ts). This is the floor if the API is bypassed.
--
-- SECURITY: no phone numbers or contact links in a public bio (§0 no phone collection,
-- §10 link blocking) — reuses private.has_contact_link from migration 7.
--
-- NOT VALID: existing rows are left alone (nobody could edit a bio before this), but every
-- insert and update from now on is checked.

alter table profiles
  add constraint profiles_bio_ok check (
    bio is null
    or (char_length(bio) between 1 and 160 and not private.has_contact_link(bio))
  ) not valid;
