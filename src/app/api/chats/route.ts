import { NextResponse } from "next/server";
import { loadInboxBundle } from "@/lib/messages/app";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { createUserClient } from "@/lib/supabase/server";

/** The mobile app's Chats tab: pending requests, chats, and the badge counts (§9 /chats). */
export async function GET(req: Request) {
  // SECURITY: auth required — resolve the user before anything else (§10)
  const session = await guardSession(req);
  if (!session.ok) return session.res;
  try {
    // SECURITY: user client only — RLS limits this to the viewer's own requests and conversations (§6)
    const inbox = await loadInboxBundle(await createUserClient(), session.userId);
    return NextResponse.json(inbox, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("inbox load failed", { error: err instanceof Error ? err.message : "unknown" });
    return fail("Couldn't load your chats. Check your connection and try again.", 500);
  }
}
