import { NextResponse } from "next/server";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { isUuid } from "@/lib/posts/input";
import { allow } from "@/lib/rate-limit";
import { createUserClient } from "@/lib/supabase/server";

/**
 * §9 Active sessions. { action: "revoke", id } ends one other device;
 * { action: "logout_all" } ends every session, this one included (§10).
 */
export async function POST(req: Request) {
  const guard = await guardSession(req);
  if (!guard.ok) return guard.res;
  const body = (await req.json().catch(() => null)) as { action?: unknown; id?: unknown } | null;
  if (!(await allow("sessions", [guard.userId]))) return fail("Too many changes today. Try again tomorrow.", 429);
  const supabase = await createUserClient();

  if (body?.action === "logout_all") {
    const { error } = await supabase.auth.signOut({ scope: "global" });
    if (error) {
      console.error("global sign out failed", { code: error.code });
      return fail("Couldn't log out your devices. Try again.", 500);
    }
    return NextResponse.json({ ok: true, next: "/login" });
  }

  if (body?.action === "revoke" && isUuid(body.id)) {
    // SECURITY: ownership — the function only ends the caller's own sessions (migration 17)
    const { data, error } = await supabase.rpc("revoke_my_session", { target: body.id });
    if (error) {
      console.error("session revoke failed", { code: error.code });
      return fail("Couldn't log out that device. Try again.", 500);
    }
    if (!data) return fail("That device is already logged out.", 404);
    return NextResponse.json({ ok: true });
  }

  return fail("That request isn't valid.", 400);
}
