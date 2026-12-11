import { NextResponse } from "next/server";
import { guardSignedIn } from "@/lib/account/guard";
import { canRestore } from "@/lib/account/deletion";
import { nextPathAfterSignIn } from "@/lib/auth/flow";
import { fail } from "@/lib/posts/engagement-route";
import { allow } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

/** Undoes "Delete my account" within the 30-day grace, back to the status it had before. */
export async function POST(req: Request) {
  const guard = await guardSignedIn(req);
  if (!guard.ok) return guard.res;
  const { profile } = guard;
  if (!canRestore(profile)) return fail("This account can't be restored.", 409);
  if (!(await allow("account", [guard.userId]))) return fail("Too many tries today. Try again tomorrow.", 429);

  const before = profile.status_before_deletion as string;
  const admin = createAdminClient();
  // SECURITY: back to the stored status only — a suspended account comes back suspended.
  const { data, error } = await admin.from("profiles")
    .update({ status: before, deletion_requested_at: null, status_before_deletion: null })
    .eq("id", guard.userId).eq("status", "deleted")
    .select("id");
  if (error || !data?.length) {
    console.error("account restore failed", { code: error?.code });
    return fail("Couldn't restore your account. Check your connection and try again.", 500);
  }
  await admin.from("audit_log").insert({
    actor_id: guard.userId, actor_role: "user", action: "account.restored",
    entity_type: "profile", entity_id: guard.userId,
  });
  return NextResponse.json({ ok: true, next: nextPathAfterSignIn({ status: before }) });
}
