import { NextResponse } from "next/server";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { createUserClient } from "@/lib/supabase/server";

const GENERIC_ERROR = "Couldn't save that. Check your connection and try again.";
const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";

/** PUT blocks the user in the path, DELETE unblocks. Both idempotent. */
export async function PUT(req: Request, ctx: IdContext) {
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;
  if (guard.id === guard.userId) return fail("You can't block yourself.", 400);

  const supabase = await createUserClient();
  // SECURITY: ownership — blocker_id comes from the session, never the client (§10)
  const { error } = await supabase.from("blocks").insert({ blocker_id: guard.userId, blocked_id: guard.id });
  if (!error || error.code === UNIQUE_VIOLATION) return NextResponse.json({ ok: true });
  if (error.code === FOREIGN_KEY_VIOLATION) return fail("Not found.", 404);
  console.error("block insert failed", { code: error.code });
  return fail(GENERIC_ERROR, 500);
}

export async function DELETE(req: Request, ctx: IdContext) {
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;

  const supabase = await createUserClient();
  // SECURITY: ownership — only the caller's own block row can match (§10, RLS blocks_own)
  const { error } = await supabase.from("blocks").delete()
    .eq("blocker_id", guard.userId).eq("blocked_id", guard.id);
  if (!error) return NextResponse.json({ ok: true });
  console.error("block delete failed", { code: error.code });
  return fail(GENERIC_ERROR, 500);
}
