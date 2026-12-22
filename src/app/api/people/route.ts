import { NextResponse } from "next/server";
import { loadPeople } from "@/lib/explore/load";
import { QUERY_MAX } from "@/lib/explore/query";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { createUserClient } from "@/lib/supabase/server";

/** People search for the mobile app's Explore (migration 20): the website's People tab as JSON. */
export async function GET(req: Request) {
  // SECURITY: auth required — resolve the user before anything else (§10)
  const session = await guardSession(req);
  if (!session.ok) return session.res;
  const q = (new URL(req.url).searchParams.get("q") ?? "").replace(/\s+/g, " ").trim().slice(0, QUERY_MAX);
  try {
    // SECURITY: user client only — search_people is SECURITY INVOKER, so blocks hide people both ways
    const people = await loadPeople(await createUserClient(), q);
    return NextResponse.json({ people }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    // SECURITY: no logging of what the user searched for (§10) — only that it failed.
    console.error("people search failed", { error: err instanceof Error ? err.message : "unknown" });
    return fail("Couldn't search. Check your connection and try again.", 500);
  }
}
