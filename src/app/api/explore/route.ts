import { NextResponse } from "next/server";
import { loadExplore } from "@/lib/explore/load";
import { parseExploreQuery } from "@/lib/explore/query";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { createUserClient } from "@/lib/supabase/server";

/** §9 /explore: the next page of results ("Show more"). Read-only. */
export async function GET(req: Request) {
  // SECURITY: auth required — resolve the user before anything else (§10)
  const session = await guardSession(req);
  if (!session.ok) return session.res;

  const query = parseExploreQuery(new URL(req.url).searchParams);
  try {
    // SECURITY: user client only — RLS decides which posts this viewer may see (§6)
    const page = await loadExplore(await createUserClient(), session.userId, query);
    return NextResponse.json(page, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    // SECURITY: no logging of what the user searched for (§10) — only that it failed.
    console.error("explore load failed", { error: err instanceof Error ? err.message : "unknown" });
    return fail("Couldn't load results. Check your connection and try again.", 500);
  }
}
