import { NextResponse } from "next/server";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient } from "@/lib/supabase/server";

/** §10: private media is served through signed URLs that last 5 minutes. */
const SIGNED_SECONDS = 300;

/**
 * A chat photo. The image tag points here, so the browser always gets a fresh
 * signed URL: a chat left open longer than 5 minutes still shows its photos.
 */
export async function GET(req: Request, ctx: IdContext) {
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;
  // SECURITY: RLS (msg_read) returns the row only to members of its conversation (§10 IDOR)
  const { data, error } = await (await createUserClient()).from("messages")
    .select("media_path").eq("id", guard.id).maybeSingle<{ media_path: string | null }>();
  if (error) {
    console.error("chat photo lookup failed", { code: error.code });
    return fail("Couldn't load that photo.", 500);
  }
  if (!data?.media_path) return fail("Not found.", 404);

  const { data: signed, error: signError } = await createAdminClient().storage
    .from("chat-media").createSignedUrl(data.media_path, SIGNED_SECONDS);
  if (signError || !signed) {
    console.error("chat photo sign failed", { error: signError?.message });
    return fail("Couldn't load that photo.", 500);
  }
  const res = NextResponse.redirect(signed.signedUrl, 302);
  res.headers.set("cache-control", "private, no-store");
  return res;
}
