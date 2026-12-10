import { NextResponse } from "next/server";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { normalizeSocial, socialInputSchema } from "@/lib/profile/socials";
import { allow } from "@/lib/rate-limit";
import { createUserClient } from "@/lib/supabase/server";

const GENERIC_ERROR = "Couldn't save that. Check your connection and try again.";
const LIMIT_ERROR = "You've changed your links a lot today. Try again tomorrow.";

/**
 * Saves one social link and who can see it (§9 /profile). An empty link removes it.
 * Returns the stored link so the form shows exactly what was kept.
 */
export async function PUT(req: Request) {
  const session = await guardSession(req);
  if (!session.ok) return session.res;

  const parsed = socialInputSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("Couldn't save that link.", 400);
  const { platform, visibility } = parsed.data;
  // SECURITY: input validation — only the platform's own https links (also a DB check, migration 15)
  const link = normalizeSocial(platform, parsed.data.url);
  if (!link.ok) return fail(link.error, 400);
  if (!(await allow("socials", [session.userId]))) return fail(LIMIT_ERROR, 429);

  const supabase = await createUserClient();
  // SECURITY: ownership — user_id comes from the session; socials_own RLS checks it again (§6)
  const { error } = link.url === null
    ? await supabase.from("social_links").delete().eq("user_id", session.userId).eq("platform", platform)
    : await supabase.from("social_links").upsert(
      { user_id: session.userId, platform, url: link.url, visibility },
      { onConflict: "user_id,platform" },
    );
  if (error) {
    // SECURITY: never log the link itself (§10) — the error code is enough.
    console.error("social link save failed", { code: error.code });
    return fail(GENERIC_ERROR, 500);
  }
  return NextResponse.json({ ok: true, url: link.url });
}
