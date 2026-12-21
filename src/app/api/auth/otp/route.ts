import { NextResponse } from "next/server";
import { z } from "zod";
import { serverEnv } from "@/lib/env";
import { isSameOrigin } from "@/lib/security/origin";
import { allow } from "@/lib/rate-limit";
import { createUserClient } from "@/lib/supabase/server";
import { TURNSTILE_ERROR, checkEmail, hashFingerprint, verifyTurnstile } from "@/lib/signup/guards";

const Body = z.object({
  email: z.string().max(254),
  turnstileToken: z.string().max(4096),
  visitorId: z.string().min(1).max(128),
  intent: z.enum(["signup", "login"]),
});

/** Sends an email OTP for signup or login (§4: blocklist + Turnstile). */
// SECURITY: auth required — this is the one route that runs before a session
// exists; Turnstile + blocklist + rate limit stand in for auth.uid().
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const { turnstileToken, visitorId, intent } = parsed.data;

  // SECURITY: disposable-email blocklist (§4)
  const email = checkEmail(parsed.data.email);
  if (!email.ok) return NextResponse.json({ error: email.error }, { status: 400 });

  // SECURITY: Turnstile verified server-side (§4, §10)
  if (!(await verifyTurnstile(turnstileToken, serverEnv.turnstileSecret()))) {
    return NextResponse.json({ error: TURNSTILE_ERROR }, { status: 400 });
  }

  const fp = hashFingerprint(visitorId);
  if (!(await allow(intent, [`fp:${fp}`, `email:${hashFingerprint(email.email)}`]))) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }

  const supabase = await createUserClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.email,
    options: { shouldCreateUser: intent === "signup" },
  });
  // Same answer whether or not the account exists, so emails can't be probed.
  // Supabase's message is generic ("Error sending confirmation email"), never the address.
  if (error) console.error("signInWithOtp failed", { intent, status: error.status, code: error.code, message: error.message });
  return NextResponse.json({ ok: true });
}
