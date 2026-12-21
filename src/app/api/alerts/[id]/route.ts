import { NextResponse } from "next/server";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { createUserClient } from "@/lib/supabase/server";

/** Deletes one of your alerts. */
export async function DELETE(req: Request, ctx: IdContext) {
  const guarded = await guardActiveUser(req, ctx);
  if (!guarded.ok) return guarded.res;
  // SECURITY: ownership — filtered on the session's user id; alerts_delete_own RLS checks again
  const { error } = await (await createUserClient()).from("search_alerts")
    .delete().eq("id", guarded.id).eq("user_id", guarded.userId);
  if (error) {
    console.error("alert delete failed", { code: error.code });
    return fail("Couldn't delete that. Check your connection and try again.", 500);
  }
  return NextResponse.json({ ok: true });
}
