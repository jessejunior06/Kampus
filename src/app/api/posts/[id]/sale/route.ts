import { NextResponse } from "next/server";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { isSaleState } from "@/lib/posts/sale";
import { allow } from "@/lib/rate-limit";
import { createUserClient } from "@/lib/supabase/server";

const GENERIC_ERROR = "Couldn't save that. Check your connection and try again.";
const LIMIT_ERROR = "You've changed this a lot today. Try again tomorrow.";

/** Marks your post for sale, reserved or sold (migration 24). */
export async function PUT(req: Request, ctx: IdContext) {
  const guarded = await guardActiveUser(req, ctx);
  if (!guarded.ok) return guarded.res;

  const body = (await req.json().catch(() => null)) as { state?: unknown } | null;
  // SECURITY: input validation — one of the three states only (also a DB check)
  if (!body || !isSaleState(body.state)) return fail("Invalid request.", 400);
  if (!(await allow("saleState", [guarded.userId]))) return fail(LIMIT_ERROR, 429);

  // SECURITY: ownership — filtered on the session's user id; posts_update_own RLS checks again
  const { data, error } = await (await createUserClient()).from("posts")
    .update({ sale_state: body.state, updated_at: new Date().toISOString() })
    .eq("id", guarded.id).eq("author_id", guarded.userId)
    .select("id").maybeSingle();
  if (error) {
    console.error("sale state failed", { code: error.code });
    return fail(GENERIC_ERROR, 500);
  }
  if (!data) return fail("You can only change your own posts.", 404);
  return NextResponse.json({ ok: true, state: body.state });
}
