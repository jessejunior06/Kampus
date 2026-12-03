-- Kampus spec §6, copied verbatim. Do not edit; add new migrations instead.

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
