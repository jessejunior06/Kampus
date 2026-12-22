import { NextResponse } from "next/server";
import { getAccount } from "@/lib/auth/account";
import { createUserClient } from "@/lib/supabase/server";
import { WANTED_LIMIT } from "@/lib/wanted/budget";
import { loadWanted } from "@/lib/wanted/load";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** The mobile app's Looking for list (§9 /wanted): open requests, newest first. `?campus=mine` for your campus. */
export async function GET(req: Request) {
  // SECURITY: auth required — resolve the user before anything else (§10)
  const { user, profile } = await getAccount();
  if (!user) return fail("Sign in first.", 401);
  if (profile?.status !== "active") return fail("Your account can't use this right now.", 403);
  const mine = new URL(req.url).searchParams.get("campus") === "mine" && profile.campus_id !== null;
  try {
    // SECURITY: user client only — wanted_page is SECURITY INVOKER, so RLS and blocks apply (§6)
    const cards = await loadWanted(await createUserClient(), user.id, mine ? profile.campus_id : null, WANTED_LIMIT);
    return NextResponse.json({ cards, nextOffset: null }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("wanted load failed", { error: err instanceof Error ? err.message : "unknown" });
    return fail("Couldn't load requests. Check your connection and try again.", 500);
  }
}
