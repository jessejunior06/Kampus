import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";
import { toNotificationView, type NotificationRow, type NotificationView } from "./view";

// The signed-in user's client only: the functions are SECURITY INVOKER, so RLS
// shows each person only their own notifications (migration 25).

const LIST_LIMIT = 50;

/** The latest notifications, newest first. */
export async function loadNotifications(supabase: SupabaseClient): Promise<NotificationView[]> {
  const { data, error } = await supabase.rpc("notification_list", { p_limit: LIST_LIMIT });
  if (error) throw new Error(`notification_list failed: ${error.message}`);
  const now = new Date();
  return ((data ?? []) as NotificationRow[]).flatMap((row) => {
    const view = toNotificationView(row, serverEnv.supabaseUrl(), now);
    return view ? [view] : [];
  });
}

/** Unread notifications, for the bell's badge. */
export async function loadUnreadNotifications(supabase: SupabaseClient): Promise<number> {
  const { data, error } = await supabase.rpc("notification_unread_count");
  if (error) throw new Error(`notification_unread_count failed: ${error.message}`);
  return Number(data ?? 0);
}

/** Opening the page marks everything read. */
export async function markNotificationsRead(supabase: SupabaseClient): Promise<void> {
  const { error } = await supabase.rpc("mark_notifications_read");
  if (error) throw new Error(`mark_notifications_read failed: ${error.message}`);
}
