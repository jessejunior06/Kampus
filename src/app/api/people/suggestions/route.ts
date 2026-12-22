import { NextResponse } from "next/server";
import { loadAddedYou, loadSuggestions } from "@/lib/people/load";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { createUserClient } from "@/lib/supabase/server";

/** The mobile app's Add friends screen (§9 /add): people who added you, and people you may know. */
export async function GET(req: Request) {
  // SECURITY: auth required — resolve the user before anything else (§10)
  const session = await guardSession(req);
  if (!session.ok) return session.res;
  try {
    // SECURITY: user client only — added_me runs with RLS; suggest_people returns public fields only
    const supabase = await createUserClient();
    const [addedYou, suggestions] = await Promise.all([loadAddedYou(supabase), loadSuggestions(supabase)]);
    return NextResponse.json({ addedYou, suggestions }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("add friends load failed", { error: err instanceof Error ? err.message : "unknown" });
    return fail("Couldn't load suggestions. Check your connection and try again.", 500);
  }
}
