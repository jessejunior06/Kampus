import { NextResponse } from "next/server";
import { hasOpenHandover } from "@/lib/feed/load";
import { loadNotifications, loadUnreadNotifications, markNotificationsRead } from "@/lib/notifications/load";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { createUserClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * The mobile app's bell (§9 /notifications, migration 25).
 * `?count=1`: the unread count and whether you're at a handover, for Home's header.
 * Otherwise: the newest 50, then marks them all read, as opening the website's page does.
 */
export async function GET(req: Request) {
  // SECURITY: auth required — resolve the user before anything else (§10)
  const session = await guardSession(req);
  if (!session.ok) return session.res;
  try {
    // SECURITY: user client only — the functions are SECURITY INVOKER, so RLS shows only your own (§6)
    const supabase = await createUserClient();
    if (new URL(req.url).searchParams.get("count") === "1") {
      const [unread, atHandover] = await Promise.all([loadUnreadNotifications(supabase), hasOpenHandover(supabase, session.userId)]);
      return NextResponse.json({ unread, atHandover }, { headers: NO_STORE });
    }
    // Loaded first, so this visit still shows which ones were new.
    const items = await loadNotifications(supabase);
    await markNotificationsRead(supabase);
    return NextResponse.json({ items }, { headers: NO_STORE });
  } catch (err) {
    console.error("notifications load failed", { error: err instanceof Error ? err.message : "unknown" });
    return fail("Couldn't load notifications. Check your connection and try again.", 500);
  }
}
