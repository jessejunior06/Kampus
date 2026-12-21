import "server-only";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { nextPathAfterSignIn } from "@/lib/auth/flow";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient, getRequestUser } from "@/lib/supabase/server";

export type OwnProfile = {
  status: string; display_name: string; tier: number; campus_id: string | null;
  username: string | null; username_changed_at: string | null;
  deletion_requested_at: string | null; status_before_deletion: string | null;
};
export type Account = { user: User | null; profile: OwnProfile | null };

/** The signed-in user and their own profile row, whatever its status. */
export async function getAccount(): Promise<Account> {
  const supabase = await createUserClient();
  const user = await getRequestUser(supabase);
  if (!user) return { user: null, profile: null };
  // SECURITY: admin read keyed on the verified auth user id only. RLS hides
  // 'deleted' profiles from their owner, but routing needs to see them.
  const { data: profile, error } = await createAdminClient()
    .from("profiles")
    .select("status, display_name, tier, campus_id, username, username_changed_at, deletion_requested_at, status_before_deletion")
    .eq("id", user.id)
    .maybeSingle<OwnProfile>();
  // A failed read is not "no profile": treating it as one sends everyone to /onboarding.
  if (error) {
    console.error("profile read failed", { code: error.code });
    throw new Error("profile read failed");
  }
  return { user, profile: profile ?? null };
}

/** For app screens that need an active account (sends others where they belong). */
export async function requireActiveAccount(): Promise<{ user: User; profile: OwnProfile }> {
  const { user, profile } = await requireAccountPath("/");
  return { user, profile: profile as OwnProfile };
}

/**
 * For pages that belong to one account state (`/`, `/onboarding`,
 * `/suspended`): sends everyone else where they belong.
 */
export async function requireAccountPath(path: string): Promise<{ user: User; profile: OwnProfile | null }> {
  const { user, profile } = await getAccount();
  if (!user) redirect("/login");
  const belongs = nextPathAfterSignIn(profile);
  if (belongs !== path) redirect(belongs);
  return { user, profile };
}
