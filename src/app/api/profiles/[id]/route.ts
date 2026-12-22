import { NextResponse } from "next/server";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { loadProfileBundle } from "@/lib/profile/bundle";
import { createUserClient } from "@/lib/supabase/server";

/** A profile for the mobile app (docs/mobile-plan.md phase 2): the website's /profile pages as JSON. */
export async function GET(req: Request, ctx: IdContext) {
  // SECURITY: auth required — resolve the user before anything else (§10)
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;
  try {
    // SECURITY: user client only — RLS decides which posts, links and saves this viewer sees (§6)
    const bundle = await loadProfileBundle(await createUserClient(), guard.userId, guard.id);
    if (!bundle) return fail("Not found.", 404);
    return NextResponse.json(bundle, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("profile load failed", { error: err instanceof Error ? err.message : "unknown" });
    return fail("Couldn't load that profile. Check your connection and try again.", 500);
  }
}
