import { NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/security/origin";
import { createUserClient } from "@/lib/supabase/server";

/** Ends this device's session. "Log out all devices" lives in settings (§9). */
export async function POST(req: Request) {
  // SECURITY: CSRF — a cross-site page must not be able to log users out.
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const supabase = await createUserClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) {
    console.error("signOut failed", { status: error.status, code: error.code });
    return NextResponse.json({ error: "Couldn't log out. Try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
