import { NextResponse } from "next/server";
import { guardSignedIn } from "@/lib/account/guard";
import { isDeleteConfirmation } from "@/lib/account/deletion";
import { fail } from "@/lib/posts/engagement-route";
import { allow } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient } from "@/lib/supabase/server";

const GENERIC_ERROR = "Couldn't delete your account. Check your connection and try again.";

/**
 * §9 "Delete my account — 30-day grace, Type DELETE to confirm". Hides the account
 * at once and signs out every device. Signing in within 30 days offers a restore;
 * after that the daily job removes everything (migration 17).
 */
export async function POST(req: Request) {
  const guard = await guardSignedIn(req);
  if (!guard.ok) return guard.res;
  const body = (await req.json().catch(() => null)) as { confirm?: unknown } | null;
  if (!isDeleteConfirmation(body?.confirm)) return fail("Type DELETE to confirm.", 400);
  if (guard.profile.status === "deleted") return fail("Your account is already being deleted.", 409);
  if (!(await allow("account", [guard.userId]))) return fail("Too many tries today. Try again tomorrow.", 429);

  const admin = createAdminClient();
  // SECURITY: status changes need the service role (migration 17 guard); keyed on the
  // session's user id, and only from the status we just read (no race to 'active').
  const { data, error } = await admin.from("profiles")
    .update({
      status: "deleted",
      status_before_deletion: guard.profile.status,
      deletion_requested_at: new Date().toISOString(),
    })
    .eq("id", guard.userId).eq("status", guard.profile.status)
    .select("id");
  if (error || !data?.length) {
    console.error("account delete failed", { code: error?.code });
    return fail(GENERIC_ERROR, 500);
  }
  await admin.from("audit_log").insert({
    actor_id: guard.userId, actor_role: "user", action: "account.deletion_requested",
    entity_type: "profile", entity_id: guard.userId,
  });
  // Every device, this one included (§10 "log out all devices").
  const { error: signOutError } = await (await createUserClient()).auth.signOut({ scope: "global" });
  if (signOutError) console.error("sign out after delete failed", { code: signOutError.code });
  return NextResponse.json({ ok: true, next: "/login" });
}
