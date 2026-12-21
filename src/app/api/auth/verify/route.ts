import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { sessionForApp } from "@/lib/auth/app-session";
import { serverEnv } from "@/lib/env";
import { isValidCode, nextPathAfterSignIn, normaliseCode } from "@/lib/auth/flow";
import { isSameOrigin } from "@/lib/security/origin";
import { allow } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient } from "@/lib/supabase/server";
import { checkEmail, hashFingerprint } from "@/lib/signup/guards";

const Body = z.object({
  email: z.string().max(254),
  code: z.string().max(32),
  /** "app": the mobile app wants the session tokens back instead of a cookie. */
  client: z.enum(["web", "app"]).optional(),
});

const BAD_CODE = "That code didn't work. Check it, or send a new one.";

/**
 * Exchanges the emailed code for a session: a cookie for the website (set server-side,
 * httpOnly), or the tokens in the response for the mobile app, which keeps them in the
 * phone's secure storage (docs/mobile-plan.md).
 */
// SECURITY: auth required — this route creates the session; the code is the
// credential. Rate-limited per email so a 6-digit code can't be brute-forced.
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const email = checkEmail(parsed.data.email);
  const code = normaliseCode(parsed.data.code);
  if (!email.ok || !isValidCode(code)) {
    return NextResponse.json({ error: "Enter the code from your email." }, { status: 400 });
  }

  if (!(await allow("verify", [`email:${hashFingerprint(email.email)}`]))) {
    return NextResponse.json({ error: "Too many attempts. Send a new code later." }, { status: 429 });
  }

  const forApp = parsed.data.client === "app";
  // The app's session must not also land in a cookie, so it gets a client with no storage.
  const supabase = forApp
    ? createClient(serverEnv.supabaseUrl(), serverEnv.supabaseAnonKey(), {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      })
    : await createUserClient();
  const { data, error } = await supabase.auth.verifyOtp({ email: email.email, token: code, type: "email" });
  if (error || !data.user) {
    // SECURITY: no logging of OTPs or emails (§10) — status only.
    console.error("verifyOtp failed", { status: error?.status, code: error?.code });
    return NextResponse.json({ error: BAD_CODE }, { status: 400 });
  }

  // Admin read keyed on the just-verified user id: RLS hides 'deleted' rows.
  const { data: profile } = await createAdminClient()
    .from("profiles")
    .select("status")
    .eq("id", data.user.id)
    .maybeSingle();
  const next = nextPathAfterSignIn(profile);
  if (forApp) {
    // SECURITY: tokens go only to the person who just proved the code; never logged.
    return NextResponse.json({ next, session: sessionForApp(data.session) }, { headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ next });
}
