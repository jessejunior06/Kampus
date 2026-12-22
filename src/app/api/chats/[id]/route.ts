import { NextResponse } from "next/server";
import { loadChatBundle } from "@/lib/messages/app";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { createUserClient } from "@/lib/supabase/server";

/** One chat for the mobile app (§9 /chats/[id]). Newer messages come from ./messages?after=. */
export async function GET(req: Request, ctx: IdContext) {
  // SECURITY: auth required — resolve the user before anything else (§10)
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;
  try {
    // SECURITY: user client only — RLS returns nothing unless the viewer is a member (§6, migration 8)
    const chat = await loadChatBundle(await createUserClient(), guard.userId, guard.id);
    if (!chat) return fail("Not found.", 404);
    return NextResponse.json(chat, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    // SECURITY: never log message bodies (§10) — only that it failed.
    console.error("chat load failed", { error: err instanceof Error ? err.message : "unknown" });
    return fail("Couldn't load this chat. Check your connection and try again.", 500);
  }
}
