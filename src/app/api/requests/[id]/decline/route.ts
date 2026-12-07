import { NextResponse } from "next/server";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { createUserClient } from "@/lib/supabase/server";

/** Declines a pending request sent to this user. The mr_update_guard trigger allows nothing else. */
export async function POST(req: Request, ctx: IdContext) {
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;

  const supabase = await createUserClient();
  // SECURITY: ownership — only requests addressed to the session user (also RLS mr_update_recipient)
  const { data, error } = await supabase.from("message_requests").update({ status: "declined" })
    .eq("id", guard.id).eq("to_user_id", guard.userId).eq("status", "pending").select("id");
  if (error) {
    console.error("decline request failed", { code: error.code });
    return fail("Couldn't decline that. Check your connection and try again.", 500);
  }
  if (!data?.length) return fail("Not found.", 404);
  return NextResponse.json({ ok: true });
}
