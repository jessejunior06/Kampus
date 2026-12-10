import { after, NextResponse } from "next/server";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { notifyRequestAccepted } from "@/lib/push/notify";
import { createUserClient } from "@/lib/supabase/server";

/** Accepts a request sent to this user: opens the conversation (accept_message_request, migration 8). */
export async function POST(req: Request, ctx: IdContext) {
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;

  const supabase = await createUserClient();
  // SECURITY: ownership — the RPC checks the request is addressed to auth.uid() (§10)
  const { data, error } = await supabase.rpc("accept_message_request", { request_id: guard.id });
  if (!error && typeof data === "string") {
    after(() => notifyRequestAccepted(guard.id, data));
    return NextResponse.json({ conversationId: data });
  }

  const msg = error?.message ?? "";
  if (msg.includes("already handled")) return fail("You've already answered this request.", 409);
  if (msg.includes("not available")) return fail("You can't message this person right now.", 403);
  if (msg.includes("not found") || msg.includes("not authorized")) return fail("Not found.", 404);
  console.error("accept request failed", { code: error?.code });
  return fail("Couldn't accept that. Check your connection and try again.", 500);
}
