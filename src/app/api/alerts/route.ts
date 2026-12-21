import { NextResponse } from "next/server";
import { alertErrorMessage, parseAlert } from "@/lib/alerts/input";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { allow } from "@/lib/rate-limit";
import { createUserClient } from "@/lib/supabase/server";

const GENERIC_ERROR = "Couldn't save that alert. Check your connection and try again.";

/** Saves an Explore search as an alert (migration 30). 5 each, checked by the database. */
export async function POST(req: Request) {
  const session = await guardSession(req);
  if (!session.ok) return session.res;
  const parsed = parseAlert(await req.json().catch(() => null));
  if (!parsed.ok) return fail(parsed.error, 400);
  if (!(await allow("alerts", [session.userId]))) return fail("You've changed your alerts a lot today. Try again tomorrow.", 429);

  // SECURITY: ownership — create_search_alert uses auth.uid(), validates every field and the limit
  const { alert } = parsed;
  const { data, error } = await (await createUserClient()).rpc("create_search_alert",
    { p_keywords: alert.keywords, p_category: alert.category, p_campus: alert.campusId });
  if (error) {
    const message = alertErrorMessage(error.message);
    if (message) return fail(message, 409);
    console.error("alert create failed", { code: error.code });
    return fail(GENERIC_ERROR, 500);
  }
  return NextResponse.json({ id: data }, { status: 201 });
}
