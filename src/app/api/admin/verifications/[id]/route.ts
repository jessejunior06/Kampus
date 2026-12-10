import { after, NextResponse } from "next/server";
import { ADMIN_GENERIC_ERROR } from "@/lib/admin/actions";
import { guardAdminRequest } from "@/lib/admin/guard";
import { fail, type IdContext } from "@/lib/posts/engagement-route";
import { isUuid } from "@/lib/posts/input";
import { notifyVerification } from "@/lib/push/notify";
import { createAdminClient } from "@/lib/supabase/admin";
import { VERIFICATION_BUCKET, parseReview, reviewErrorMessage } from "@/lib/verification/review";

/**
 * §9 /admin/tier1: approve or reject one submission. The RPC sets the tier and logs to
 * moderation_actions + audit_log; then the document is deleted right away (§3).
 */
export async function POST(req: Request, ctx: IdContext) {
  // SECURITY: admin role + AAL2 + same-origin, resolved from the session (§9, §10)
  const guard = await guardAdminRequest(req);
  if (!guard.ok) return guard.res;
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail("That submission doesn't exist.", 404);

  const parsed = parseReview(await req.json().catch(() => null));
  if (!parsed.ok) return fail(parsed.error, 400);

  const admin = createAdminClient();
  // SECURITY: the admin id comes from the session, never the client; the RPC re-checks the admins table
  const { data: path, error } = await admin.rpc("admin_review_verification", {
    p_admin: guard.userId, p_submission: id, p_decision: parsed.decision, p_notes: parsed.notes,
  });
  if (error) {
    const message = reviewErrorMessage(error.message);
    if (message === ADMIN_GENERIC_ERROR) console.error("admin_review_verification failed", { code: error.code });
    return fail(message, message === ADMIN_GENERIC_ERROR ? 500 : 400);
  }

  // §3: delete the document now. If this fails, delete_after = now() leaves it for the §11 cleanup job.
  if (typeof path === "string") {
    const { error: removeError } = await admin.storage.from(VERIFICATION_BUCKET).remove([path]);
    if (removeError) console.error("verification document delete failed", { submission: id });
    else await admin.from("verification_submissions").update({ document_path: null }).eq("id", id);
  }
  const { data: row } = await admin.from("verification_submissions").select("user_id").eq("id", id)
    .maybeSingle<{ user_id: string }>();
  if (row) after(() => notifyVerification(row.user_id, parsed.decision));
  return NextResponse.json({ ok: true });
}
