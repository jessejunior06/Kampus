import { NextResponse } from "next/server";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { bioInputSchema, normalizeBio } from "@/lib/profile/bio";
import { allow } from "@/lib/rate-limit";
import { createUserClient } from "@/lib/supabase/server";

const GENERIC_ERROR = "Couldn't save that. Check your connection and try again.";
const LIMIT_ERROR = "You've changed your bio a lot today. Try again tomorrow.";

/** Saves your bio (§9 /profile). Empty clears it. Returns the stored bio so the form shows what was kept. */
export async function PUT(req: Request) {
  const session = await guardSession(req);
  if (!session.ok) return session.res;

  const parsed = bioInputSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("Couldn't save that bio.", 400);
  // SECURITY: input validation — 160 chars, no links or phone numbers (also a DB check, migration 16)
  const result = normalizeBio(parsed.data.bio);
  if (!result.ok) return fail(result.error, 400);
  if (!(await allow("bio", [session.userId]))) return fail(LIMIT_ERROR, 429);

  // SECURITY: ownership — the row id comes from the session; profiles_update_own RLS checks it again (§6)
  const { error } = await (await createUserClient())
    .from("profiles")
    .update({ bio: result.bio, updated_at: new Date().toISOString() })
    .eq("id", session.userId);
  if (error) {
    // SECURITY: never log the bio itself (§10) — the error code is enough.
    console.error("bio save failed", { code: error.code });
    return fail(GENERIC_ERROR, 500);
  }
  return NextResponse.json({ ok: true, bio: result.bio });
}
