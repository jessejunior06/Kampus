import { NextResponse } from "next/server";
import { getAccount } from "@/lib/auth/account";
import { nextUsernameChange } from "@/lib/profile/username";
import { loadSettings } from "@/lib/settings/load";
import { createUserClient } from "@/lib/supabase/server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** The mobile app's Settings (§9 /profile/settings): username, two-factor and devices. */
export async function GET() {
  // SECURITY: auth required — resolve the user before anything else (§10)
  const { user, profile } = await getAccount();
  if (!user) return fail("Sign in first.", 401);
  if (profile?.status !== "active") return fail("Your account can't use this right now.", 403);
  try {
    // SECURITY: user client only — list_my_sessions returns only the caller's own, never IPs (migration 17)
    const data = await loadSettings(await createUserClient(), user.id);
    return NextResponse.json({
      username: profile.username,
      nextUsernameChange: nextUsernameChange(profile.username_changed_at)?.toISOString() ?? null,
      twoFactorOn: data.twoFactorOn,
      isAdmin: data.isAdmin,
      sessions: data.sessions,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("settings load failed", { error: err instanceof Error ? err.message : "unknown" });
    return fail("Couldn't load your settings. Check your connection and try again.", 500);
  }
}
