import { NextResponse } from "next/server";
import { guardSignedIn } from "@/lib/account/guard";
import { parseTotpCode } from "@/lib/admin/actions";
import { nextPathAfterSignIn } from "@/lib/auth/flow";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { allow } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient } from "@/lib/supabase/server";

const GENERIC_ERROR = "Couldn't reach the server. Check your connection and try again.";
const WRONG_CODE = "That code didn't work. Check the time on your phone and try again.";

/**
 * §9 "Two-factor authentication — TOTP setup", for every student.
 * { step: "enroll" } starts setup (QR); { step: "verify", code } checks a code, both when
 * finishing setup and at sign-in. The database then requires it (migration 17).
 * SECURITY: never log codes or the TOTP secret (§10).
 */
export async function POST(req: Request) {
  const body = (await req.clone().json().catch(() => null)) as Record<string, unknown> | null;
  if (body?.step === "enroll") return enroll(req);
  if (body?.step === "verify") return verify(req, body.code);
  return fail("That request isn't valid.", 400);
}

async function enroll(req: Request) {
  const guard = await guardSession(req);
  if (!guard.ok) return guard.res;
  const supabase = await createUserClient();
  const { data: factors, error } = await supabase.auth.mfa.listFactors();
  if (error || !factors) return fail(GENERIC_ERROR, 500);
  if (factors.totp.length > 0) return fail("Two-factor is already on.", 409);
  // Drop half-finished setups so only one QR is ever live.
  const stale = factors.all.filter((f) => f.factor_type === "totp" && f.status === "unverified");
  await Promise.all(stale.map((f) => supabase.auth.mfa.unenroll({ factorId: f.id })));
  const { data, error: enrollError } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "SlydThru" });
  if (enrollError || !data) {
    console.error("mfa enroll failed", { code: enrollError?.code });
    return fail(GENERIC_ERROR, 500);
  }
  return NextResponse.json({ qr: data.totp.qr_code, secret: data.totp.secret });
}

async function verify(req: Request, rawCode: unknown) {
  // Any status: a suspended account with 2FA still needs to get past the code screen.
  const guard = await guardSignedIn(req);
  if (!guard.ok) return guard.res;
  const code = parseTotpCode(rawCode);
  if (!code) return fail("Enter the 6-digit code from your authenticator app.", 400);
  // SECURITY: rate limit guesses per user (brute-force guard)
  if (!(await allow("mfa", [`mfa:${guard.userId}`]))) return fail("Too many tries. Wait an hour and try again.", 429);
  const supabase = await createUserClient();
  const { data: factors, error } = await supabase.auth.mfa.listFactors();
  if (error || !factors) return fail(GENERIC_ERROR, 500);
  const pending = factors.all.filter((f) => f.factor_type === "totp" && f.status === "unverified").at(-1);
  const factorId = factors.totp[0]?.id ?? pending?.id;
  if (!factorId) return fail("Set up your authenticator first.", 400);
  const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (verifyError) return fail(WRONG_CODE, 400);
  return NextResponse.json({ ok: true, next: nextPathAfterSignIn(guard.profile) });
}

/** Turns two-factor off. Only from a session that has already passed it; never for admins. */
export async function DELETE(req: Request) {
  const guard = await guardSession(req);
  if (!guard.ok) return guard.res;
  const supabase = await createUserClient();
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") return fail("Enter a code from your authenticator first.", 403);
  // SECURITY: 2FA mandatory for admins (§10); the admins table is service-role only.
  const { data: admin } = await createAdminClient().from("admins").select("user_id").eq("user_id", guard.userId).maybeSingle();
  if (admin) return fail("Admin accounts must keep two-factor on.", 403);
  if (!(await allow("sessions", [guard.userId]))) return fail("Too many changes today. Try again tomorrow.", 429);

  const { data: factors, error } = await supabase.auth.mfa.listFactors();
  if (error || !factors) return fail(GENERIC_ERROR, 500);
  const totp = factors.all.filter((f) => f.factor_type === "totp");
  const results = await Promise.all(totp.map((f) => supabase.auth.mfa.unenroll({ factorId: f.id })));
  if (results.some((r) => r.error)) {
    console.error("mfa unenroll failed", { count: results.filter((r) => r.error).length });
    return fail(GENERIC_ERROR, 500);
  }
  return NextResponse.json({ ok: true });
}
