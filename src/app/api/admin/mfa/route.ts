import { NextResponse } from "next/server";
import { parseTotpCode } from "@/lib/admin/actions";
import { guardAdminRequest } from "@/lib/admin/guard";
import { fail } from "@/lib/posts/engagement-route";
import { allow } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient } from "@/lib/supabase/server";

const GENERIC_ERROR = "Couldn't reach the server. Check your connection and try again.";
const WRONG_CODE = "That code didn't work. Check the time on your phone and try again.";

/**
 * Admin TOTP (§9: "TOTP required"; §10: mandatory for admins).
 * { step: "enroll" } starts setup and returns the QR; { step: "verify", code } raises the session to AAL2.
 * SECURITY: never log codes or the TOTP secret (§10 no logging of tokens).
 */
export async function POST(req: Request) {
  const guard = await guardAdminRequest(req, { needsMfa: false });
  if (!guard.ok) return guard.res;

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const supabase = await createUserClient();
  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  if (listError || !factors) return fail(GENERIC_ERROR, 500);
  const verified = factors.totp[0];

  if (body?.step === "enroll") {
    if (verified) return fail("Your authenticator is already set up. Enter a code instead.", 409);
    // Drop half-finished setups so only one QR is ever live.
    const stale = factors.all.filter((f) => f.factor_type === "totp" && f.status === "unverified");
    await Promise.all(stale.map((f) => supabase.auth.mfa.unenroll({ factorId: f.id })));
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "SlydThru admin" });
    if (error || !data) {
      console.error("mfa enroll failed", { code: error?.code });
      return fail(GENERIC_ERROR, 500);
    }
    return NextResponse.json({ qr: data.totp.qr_code, secret: data.totp.secret });
  }

  if (body?.step === "verify") {
    const code = parseTotpCode(body.code);
    if (!code) return fail("Enter the 6-digit code from your authenticator app.", 400);
    // SECURITY: rate limit guesses per admin
    if (!(await allow("mfa", [`mfa:${guard.userId}`]))) return fail("Too many tries. Wait an hour and try again.", 429);
    const pending = factors.all.filter((f) => f.factor_type === "totp" && f.status === "unverified").at(-1);
    const factorId = verified?.id ?? pending?.id;
    if (!factorId) return fail("Set up your authenticator first.", 400);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (error) return fail(WRONG_CODE, 400);
    // SECURITY: every admin action is logged (§9)
    await createAdminClient().from("audit_log").insert({
      actor_id: guard.userId, actor_role: "admin", action: verified ? "admin.mfa_verified" : "admin.mfa_enrolled",
    });
    return NextResponse.json({ ok: true });
  }

  return fail("That request isn't valid.", 400);
}
