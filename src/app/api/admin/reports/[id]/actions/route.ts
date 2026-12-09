import { NextResponse } from "next/server";
import { ADMIN_GENERIC_ERROR, adminErrorMessage, parseAdminAction } from "@/lib/admin/actions";
import { guardAdminRequest } from "@/lib/admin/guard";
import { fail, type IdContext } from "@/lib/posts/engagement-route";
import { isUuid } from "@/lib/posts/input";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * One moderation action on one report (§9 /admin/reports/[id]).
 * admin_moderate changes the target and writes moderation_actions + audit_log in one transaction.
 */
export async function POST(req: Request, ctx: IdContext) {
  // SECURITY: admin role + AAL2 + same-origin, resolved from the session (§9, §10)
  const guard = await guardAdminRequest(req);
  if (!guard.ok) return guard.res;
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail("That report doesn't exist.", 404);

  const parsed = parseAdminAction(await req.json().catch(() => null));
  if (!parsed.ok) return fail(parsed.error, 400);

  // SECURITY: the admin id comes from the session, never the client; the RPC re-checks the admins table
  const { error } = await createAdminClient().rpc("admin_moderate", {
    p_admin: guard.userId, p_report: id, p_action: parsed.action, p_notes: parsed.notes,
  });
  if (!error) return NextResponse.json({ ok: true });

  const message = adminErrorMessage(error.message);
  if (message === ADMIN_GENERIC_ERROR) console.error("admin_moderate failed", { code: error.code });
  return fail(message, message === ADMIN_GENERIC_ERROR ? 500 : 400);
}
