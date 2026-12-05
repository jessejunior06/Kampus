import { NextResponse } from "next/server";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { createUserClient } from "@/lib/supabase/server";

/** Deletes the signed-in user's own comment. */
export async function DELETE(req: Request, ctx: IdContext) {
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;
  const supabase = await createUserClient();
  // SECURITY: ownership — matched on author_id from the session, and RLS allows own deletes only (§6)
  const { data, error } = await supabase
    .from("comments").delete().eq("id", guard.id).eq("author_id", guard.userId).select("id");
  if (error) {
    console.error("comment delete failed", { code: error.code });
    return fail("Couldn't delete that. Check your connection and try again.", 500);
  }
  if (!data?.length) return fail("Not found.", 404);
  return NextResponse.json({ ok: true });
}
