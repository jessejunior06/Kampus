-- Kampus: storage buckets for post photos (§10 Storage).
--
--   post-media      public: photos that passed the nudity scan, shown in the feed
--   pending-review  private: photos held because the scan failed or errored
--                   (fail closed); only the admin console reads them
--
-- No storage.objects policies on purpose: browsers never upload directly.
-- Every upload goes through /api/posts (service role) after the magic-byte
-- check, EXIF strip and scan. Public-bucket files are readable by URL.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('post-media', 'post-media', true, 5242880, array['image/jpeg']),
  ('pending-review', 'pending-review', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;
