import { NextResponse } from "next/server";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { allow } from "@/lib/rate-limit";
import { checkUsername, usernameDbError, usernameInputSchema } from "@/lib/profile/username";
import { createUserClient } from "@/lib/supabase/server";

const GENERIC_ERROR = "Couldn't save that. Check your connection and try again.";
const LIMIT_ERROR = "You've tried a lot of usernames today. Try again tomorrow.";

/**
 * Sets or changes your @username (CLAUDE.md §5 "Additions — usernames"). The database
 * enforces uniqueness and the once-every-30-days rule (migration 20).
 */
export async function PUT(req: Request) {
  const session = await guardSession(req);
  if (!session.ok) return session.res;

  const parsed = usernameInputSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("Couldn't save that username.", 400);
  // SECURITY: input validation — format, no phone numbers or links, reserved names (also a DB check)
  const result = checkUsername(parsed.data.username);
  if (!result.ok) return fail(result.error, 400);
  if (!(await allow("username", [session.userId]))) return fail(LIMIT_ERROR, 429);

  // SECURITY: ownership — the row id comes from the session; profiles_update_own RLS checks it again (§6)
  const { error } = await (await createUserClient())
    .from("profiles")
    .update({ username: result.username, updated_at: new Date().toISOString() })
    .eq("id", session.userId);
  if (error) {
    const friendly = usernameDbError(error);
    if (friendly) return fail(friendly, 409);
    console.error("username save failed", { code: error.code });
    return fail(GENERIC_ERROR, 500);
  }
  return NextResponse.json({ ok: true, username: result.username });
}
