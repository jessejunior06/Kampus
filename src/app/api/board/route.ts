import { NextResponse } from "next/server";
import { getAccount } from "@/lib/auth/account";
import { BOARD_LIMIT, parseBoardFilter } from "@/lib/board/kinds";
import { loadBoard } from "@/lib/board/load";
import { createUserClient } from "@/lib/supabase/server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** The mobile app's noticeboard (§9 /board): open posts from 14 days. `?kind=lost|found|notice`, `?campus=mine`. */
export async function GET(req: Request) {
  // SECURITY: auth required — resolve the user before anything else (§10)
  const { user, profile } = await getAccount();
  if (!user) return fail("Sign in first.", 401);
  if (profile?.status !== "active") return fail("Your account can't use this right now.", 403);
  const params = new URL(req.url).searchParams;
  const kind = parseBoardFilter(params.get("kind"));
  const mine = params.get("campus") === "mine" && profile.campus_id !== null;
  try {
    // SECURITY: user client only — board_page is SECURITY INVOKER, so RLS and blocks apply (§6)
    const cards = await loadBoard(await createUserClient(), user.id, kind, mine ? profile.campus_id : null, BOARD_LIMIT);
    return NextResponse.json({ cards, nextOffset: null }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("board load failed", { error: err instanceof Error ? err.message : "unknown" });
    return fail("Couldn't load the board. Check your connection and try again.", 500);
  }
}
