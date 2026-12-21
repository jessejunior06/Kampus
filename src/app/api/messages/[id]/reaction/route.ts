import { NextResponse } from "next/server";
import { isReaction } from "@/lib/messages/reactions";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { allow } from "@/lib/rate-limit";
import { createUserClient } from "@/lib/supabase/server";

const GENERIC_ERROR = "Couldn't save that. Check your connection and try again.";

/** React to a message with one of the six, or { emoji: null } to remove yours (migration 29). */
export async function PUT(req: Request, ctx: IdContext) {
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;
  const body = (await req.json().catch(() => null)) as { emoji?: unknown } | null;
  // SECURITY: input validation — one of the six or null (also a DB check)
  if (!body || (body.emoji !== null && !isReaction(body.emoji))) return fail("Invalid request.", 400);
  if (!(await allow("reaction", [guard.userId]))) return fail("You've reacted a lot this hour. Try again later.", 429);

  // SECURITY: ownership — react_to_message checks membership, blocks and deleted messages
  const { error } = await (await createUserClient())
    .rpc("react_to_message", { p_message: guard.id, p_emoji: body.emoji });
  if (error) {
    if (error.message.includes("message not found")) return fail("This message isn't available.", 404);
    console.error("reaction failed", { code: error.code });
    return fail(GENERIC_ERROR, 500);
  }
  return NextResponse.json({ ok: true });
}
