import { NextResponse } from "next/server";
import { loadReceipt } from "@/lib/handover/load";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { canReview, revealDate } from "@/lib/reviews/input";
import { loadHandoverReviews } from "@/lib/reviews/load";
import { createUserClient } from "@/lib/supabase/server";

/** The mobile app's receipt (§9 handover, migration 28): who, what, when, and both reviews once revealed. */
export async function GET(req: Request, ctx: IdContext) {
  // SECURITY: auth required — resolve the user before anything else (§10)
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;
  try {
    // SECURITY: RLS (handovers_read) — only the buyer and seller see it; no hashes (migration 18)
    const supabase = await createUserClient();
    const receipt = await loadReceipt(supabase, guard.userId, guard.id);
    if (!receipt) return fail("Not found.", 404);
    const { confirmedAt } = receipt;
    const reviews = confirmedAt
      ? await loadHandoverReviews(supabase, guard.userId, receipt.id, receipt.other.name)
      : { mine: null, theirs: null };
    return NextResponse.json({
      receipt, reviews,
      canReview: canReview(confirmedAt, new Date()),
      revealOn: confirmedAt ? revealDate(confirmedAt) : null,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("receipt load failed", { error: err instanceof Error ? err.message : "unknown" });
    return fail("Couldn't load this receipt. Check your connection and try again.", 500);
  }
}
