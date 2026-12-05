import { NextResponse } from "next/server";
import { getAccount } from "@/lib/auth/account";
import { loadFeed } from "@/lib/feed/load";
import { parseFeedQuery } from "@/lib/feed/query";
import { createUserClient } from "@/lib/supabase/server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** §9 home feed pages (infinite scroll, pull-to-refresh, mode switch). Read-only. */
export async function GET(req: Request) {
  // SECURITY: auth required — resolve the user before anything else (§10)
  const { user, profile } = await getAccount();
  if (!user) return fail("Sign in first.", 401);
  if (profile?.status !== "active") return fail("Your account can't use the feed right now.", 403);

  const query = parseFeedQuery(new URL(req.url).searchParams);
  if (!query) return fail("Invalid request.", 400);

  try {
    // SECURITY: user client only — RLS decides which posts this viewer may see (§6)
    const page = await loadFeed(await createUserClient(), user.id, query);
    return NextResponse.json(page, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("feed load failed", { mode: query.mode, error: err instanceof Error ? err.message : "unknown" });
    return fail("Couldn't load the feed. Check your connection and try again.", 500);
  }
}
