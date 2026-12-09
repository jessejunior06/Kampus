-- Admin console: who is an admin, and the one function every moderation action goes through.
-- SECURITY: admins has RLS on and no policies, so the app's users can neither read nor write it.
-- SECURITY: admin_moderate is callable only by service_role (the admin API routes), never from a browser.

create table admins (
  user_id uuid primary key references profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table admins enable row level security;
revoke all on admins from anon, authenticated;

create or replace function public.admin_moderate(
  p_admin uuid, p_report uuid, p_action text, p_notes text
) returns void
language plpgsql security definer set search_path = public as $$
declare
  rep reports;
  target_user uuid;
  notes text := nullif(left(btrim(coalesce(p_notes, '')), 1000), '');
begin
  if not exists (select 1 from admins where user_id = p_admin) then
    raise exception 'not an admin';
  end if;

  select * into rep from reports where id = p_report for update;
  if rep.id is null then raise exception 'report not found'; end if;

  target_user := case rep.target_type
    when 'post'    then (select author_id from posts where id = rep.target_id)
    when 'comment' then (select author_id from comments where id = rep.target_id)
    when 'message' then (select sender_id from messages where id = rep.target_id)
    when 'user'    then rep.target_id
  end;

  if p_action in ('mute', 'suspend', 'ban') and target_user = p_admin then
    raise exception 'you can''t % yourself', p_action;
  end if;

  case p_action
    when 'hide' then
      case rep.target_type
        when 'post'    then update posts set status = 'hidden', hidden_at = now(), updated_at = now() where id = rep.target_id;
        when 'comment' then update comments set status = 'hidden' where id = rep.target_id;
        when 'message' then update messages set deleted_at = coalesce(deleted_at, now()) where id = rep.target_id;
        else raise exception 'can''t hide a user';
      end case;
    when 'restore' then
      case rep.target_type
        when 'post'    then update posts set status = 'published', hidden_at = null, updated_at = now() where id = rep.target_id;
        when 'comment' then update comments set status = 'published' where id = rep.target_id;
        when 'message' then update messages set deleted_at = null where id = rep.target_id;
        else raise exception 'can''t restore a user';
      end case;
    when 'warn' then
      if target_user is null then raise exception 'nobody to warn'; end if;
      insert into notifications (user_id, type, payload)
        values (target_user, 'moderation_warning', jsonb_build_object('report_id', rep.id, 'notes', notes));
    when 'mute' then
      update profiles set can_send_messages_after = greatest(can_send_messages_after, now() + interval '7 days'),
        updated_at = now() where id = target_user;
    when 'suspend' then
      update profiles set status = 'suspended', updated_at = now() where id = target_user;
    when 'ban' then
      update profiles set status = 'banned', banned_reason = notes, banned_at = now(), updated_at = now()
        where id = target_user;
    when 'reinstate' then
      update profiles set status = 'active', banned_reason = null, banned_at = null, updated_at = now()
        where id = target_user and status in ('suspended', 'banned');
    when 'dismiss' then
      null;
    else
      raise exception 'unknown action';
  end case;

  update reports set
    status = case when p_action = 'dismiss' then 'dismissed' else 'actioned' end,
    handled_by = p_admin, handled_at = now(), resolution_notes = notes
  where id = rep.id;

  insert into moderation_actions (report_id, admin_id, target_user_id, action, notes)
    values (rep.id, p_admin, target_user, p_action, notes);

  insert into audit_log (actor_id, actor_role, action, entity_type, entity_id)
    values (p_admin, 'admin', 'moderation.' || p_action, rep.target_type, rep.target_id);
end;
$$;

revoke all on function public.admin_moderate(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_moderate(uuid, uuid, text, text) to service_role;
