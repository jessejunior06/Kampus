import { after, NextResponse } from "next/server";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { notifyAdded } from "@/lib/push/notify";
import { allow } from "@/lib/rate-limit";
import { createUserClient } from "@/lib/supabase/server";

const GENERIC_ERROR = "Couldn't do that. Check your connection and try again.";

type AddResult = { status: "added" | "friends"; conversation_id: string | null };

/**
 * Adds someone (CLAUDE.md §5 Part 2, add_person() in migration 21). If they'd already added
 * you, you're friends and the response carries your chat's id.
 */
export async function PUT(req: Request, ctx: IdContext) {
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;
  if (guard.id === guard.userId) return fail("You can't add yourself.", 400);
  // SECURITY: rate limit, per user (also capped at 50 a day in add_person)
  if (!(await allow("add", [guard.userId]))) return fail("You've added a lot of people today. Try again tomorrow.", 429);

  // SECURITY: the RPC takes the adder from auth.uid(), never from the client, and checks
  // both accounts are active and not blocked either way (§10 ownership checks)
  const { data, error } = await (await createUserClient()).rpc("add_person", { p_user: guard.id });
  if (error) {
    const msg = error.message ?? "";
    if (msg.includes("not available")) return fail("You can't add this person.", 403);
    if (msg.includes("add limit")) return fail("You've added a lot of people today. Try again tomorrow.", 429);
    console.error("add person failed", { code: error.code });
    return fail(GENERIC_ERROR, 500);
  }
  const result = data as AddResult;
  after(() => notifyAdded(guard.id, guard.userId, result.status === "friends" ? result.conversation_id : null));
  return NextResponse.json({ status: result.status, conversationId: result.conversation_id });
}

/** Removes your add. Any chat you already have stays; they aren't told. */
export async function DELETE(req: Request, ctx: IdContext) {
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;
  // SECURITY: ownership — keyed on the session's user; connections_delete_own RLS checks it again
  const { error } = await (await createUserClient()).from("connections").delete()
    .eq("from_user_id", guard.userId).eq("to_user_id", guard.id);
  if (error) {
    console.error("remove add failed", { code: error.code });
    return fail(GENERIC_ERROR, 500);
  }
  return NextResponse.json({ status: "removed" });
}
