import { after, NextResponse } from "next/server";
import { pushReview } from "@/lib/push/bell-notify";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { allow } from "@/lib/rate-limit";
import { parseReview, reviewErrorMessage } from "@/lib/reviews/input";
import { createUserClient } from "@/lib/supabase/server";

const GENERIC_ERROR = "Couldn't save your review. Check your connection and try again.";

/** Review the other person in a confirmed handover (migration 28). */
export async function POST(req: Request, ctx: IdContext) {
  const guarded = await guardActiveUser(req, ctx);
  if (!guarded.ok) return guarded.res;

  const parsed = parseReview(await req.json().catch(() => null));
  if (!parsed.ok) return fail(parsed.error, 400);
  if (!(await allow("review", [guarded.userId]))) return fail("You've written a lot of reviews today. Try again tomorrow.", 429);

  // SECURITY: ownership — submit_review checks the caller is in this confirmed handover,
  // the 14-day window, and blocks links and phone numbers (migration 28)
  const { data, error } = await (await createUserClient())
    .rpc("submit_review", { p_handover: guarded.id, p_rating: parsed.rating, p_body: parsed.body });
  if (error) {
    const message = reviewErrorMessage(error.message);
    if (message) return fail(message, 409);
    console.error("review failed", { code: error.code });
    return fail(GENERIC_ERROR, 500);
  }
  after(() => pushReview(guarded.id, guarded.userId));
  return NextResponse.json({ ok: true, revealed: Boolean((data as { revealed?: boolean } | null)?.revealed) });
}
