-- §3 Tier 1: students upload a student ID or enrollment letter, an admin reviews it by hand,
-- and the file is deleted as soon as it's reviewed (24h at the latest, §11 job 3).
--
-- SECURITY: verification-docs is private with no storage.objects policies: browsers never
-- touch it. /api/verification uploads (service role) and /admin/tier1 reads via 5-minute signed URLs.
-- SECURITY: admin_review_verification is callable only by service_role (the admin API route).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('verification-docs', 'verification-docs', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

-- §11 job 3 clears the path once the file is deleted.
alter table verification_submissions alter column document_path drop not null;

-- SECURITY: a submission can only point at a file in the submitter's own folder.
alter table verification_submissions add constraint vs_own_folder
  check (document_path is null or document_path like user_id::text || '/%');

-- One pending submission per student; a rejected student can try again.
create unique index vs_one_pending_idx on verification_submissions (user_id) where status = 'pending';

create or replace function public.admin_review_verification(
  p_admin uuid, p_submission uuid, p_decision text, p_notes text
) returns text
language plpgsql security definer set search_path = public as $$
declare
  sub verification_submissions;
  person profiles;
  notes text := nullif(left(btrim(coalesce(p_notes, '')), 1000), '');
begin
  if not exists (select 1 from admins where user_id = p_admin) then
    raise exception 'not an admin';
  end if;
  if p_decision not in ('approve', 'reject') then raise exception 'unknown decision'; end if;

  select * into sub from verification_submissions where id = p_submission for update;
  if sub.id is null then raise exception 'submission not found'; end if;
  if sub.status <> 'pending' then raise exception 'already reviewed'; end if;

  if p_decision = 'approve' then
    select * into person from profiles where id = sub.user_id for update;
    if person.status <> 'active' then raise exception 'account isn''t active'; end if;
    update profiles set tier = greatest(tier, 1), updated_at = now() where id = sub.user_id;
  elsif notes is null then
    raise exception 'a rejection needs a reason';
  end if;

  -- §3: the document is deleted on either outcome; delete_after = now marks it due.
  update verification_submissions
    set status = case when p_decision = 'approve' then 'approved' else 'rejected' end,
        reviewed_by = p_admin, reviewed_at = now(), review_notes = notes, delete_after = now()
    where id = sub.id;

  insert into notifications (user_id, type, payload)
    values (sub.user_id,
            case when p_decision = 'approve' then 'verification_approved' else 'verification_rejected' end,
            jsonb_build_object('notes', notes));

  insert into moderation_actions (report_id, admin_id, target_user_id, action, notes)
    values (null, p_admin, sub.user_id, 'verification.' || p_decision, notes);
  insert into audit_log (actor_id, actor_role, action, entity_type, entity_id)
    values (p_admin, 'admin', 'verification.' || p_decision, 'verification_submission', sub.id);

  return sub.document_path;
end;
$$;
revoke all on function public.admin_review_verification(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_review_verification(uuid, uuid, text, text) to service_role;
