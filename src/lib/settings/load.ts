import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { timeAgo } from "@/lib/feed/cards";
import { createAdminClient } from "@/lib/supabase/admin";
import { describeDevice } from "./devices";

export type SettingsData = {
  passkeys: { id: string; name: string; added: string; lastUsed: string | null }[];
  twoFactorOn: boolean;
  isAdmin: boolean;
  sessions: { id: string; device: string; lastActive: string; isCurrent: boolean }[];
};

type SessionRow = { id: string; last_active: string | null; created_at: string; user_agent: string | null; is_current: boolean };

/** Everything /profile/settings shows, read as the signed-in user. */
export async function loadSettings(supabase: SupabaseClient, userId: string, now = new Date()): Promise<SettingsData> {
  const [passkeys, factors, sessions, admin] = await Promise.all([
    supabase.auth.passkey.list(),
    supabase.auth.mfa.listFactors(),
    // SECURITY: the function returns only the caller's own sessions, never IPs (migration 17)
    supabase.rpc("list_my_sessions"),
    // SECURITY: the admins table is service-role only (migration 11); keyed on the verified user id
    createAdminClient().from("admins").select("user_id").eq("user_id", userId).maybeSingle(),
  ]);

  return {
    // Passkeys may be off in the Supabase dashboard; then the list is just empty.
    passkeys: (passkeys.data ?? []).map((p) => ({
      id: p.id,
      name: p.friendly_name || "Passkey",
      added: timeAgo(p.created_at, now),
      lastUsed: p.last_used_at ? timeAgo(p.last_used_at, now) : null,
    })),
    twoFactorOn: (factors.data?.totp.length ?? 0) > 0,
    isAdmin: Boolean(admin.data),
    sessions: ((sessions.data ?? []) as SessionRow[]).map((s) => ({
      id: s.id,
      device: describeDevice(s.user_agent),
      lastActive: timeAgo(s.last_active ?? s.created_at, now),
      isCurrent: s.is_current,
    })),
  };
}
