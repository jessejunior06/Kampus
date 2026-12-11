import { NextResponse } from "next/server";
import { z } from "zod";
import { nextPathAfterSignIn } from "@/lib/auth/flow";
import { passkeyVerifySchema, readSmallJson } from "@/lib/auth/passkey";
import { serverEnv } from "@/lib/env";
import { fail } from "@/lib/posts/engagement-route";
import { allow } from "@/lib/rate-limit";
import { isSameOrigin } from "@/lib/security/origin";
import { TURNSTILE_ERROR, hashFingerprint, verifyTurnstile } from "@/lib/signup/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient } from "@/lib/supabase/server";

const StartBody = z.object({
  step: z.literal("start"),
  turnstileToken: z.string().max(4096),
  visitorId: z.string().min(1).max(128),
});

const DIDNT_WORK = "That didn't work. Try again, or sign in with an email code.";

type Client = Awaited<ReturnType<typeof createUserClient>>;
type Credential = Parameters<Client["auth"]["passkey"]["verifyAuthentication"]>[0]["credential"];

/**
 * "Sign in with Face ID / fingerprint" (§9, §10 Passkeys), in two steps on the server
 * so the session lands in the httpOnly cookie (§10).
 * SECURITY: auth required — runs before a session exists; Turnstile + rate limit
 * stand in for auth.uid(), like the email code (§4).
 */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return fail("Forbidden.", 403);
  const body = await readSmallJson(req);
  const supabase = await createUserClient();

  const start = StartBody.safeParse(body);
  if (start.success) {
    // SECURITY: Turnstile verified server-side on login (§4, §10)
    if (!(await verifyTurnstile(start.data.turnstileToken, serverEnv.turnstileSecret()))) {
      return fail(TURNSTILE_ERROR, 400);
    }
    if (!(await allow("passkey", [`fp:${hashFingerprint(start.data.visitorId)}`]))) {
      return fail("Too many attempts. Try again later.", 429);
    }
    const { data, error } = await supabase.auth.passkey.startAuthentication();
    if (error || !data) {
      console.error("passkey sign-in start failed", { code: error?.code });
      return fail(DIDNT_WORK, 500);
    }
    return NextResponse.json({ challengeId: data.challenge_id, options: data.options });
  }

  const verify = passkeyVerifySchema.safeParse(body);
  if (!verify.success) return fail("That request isn't valid.", 400);
  // The challenge is single-use and expires in minutes, so it can't be replayed.
  const { data, error } = await supabase.auth.passkey.verifyAuthentication({
    challengeId: verify.data.challengeId,
    credential: verify.data.credential as unknown as Credential,
  });
  if (error || !data?.user) {
    // SECURITY: no credential data in logs (§10).
    console.error("passkey sign-in failed", { code: error && "code" in error ? error.code : undefined });
    return fail(DIDNT_WORK, 400);
  }
  // Admin read keyed on the just-verified user id: RLS hides 'deleted' rows.
  const { data: profile } = await createAdminClient()
    .from("profiles").select("status").eq("id", data.user.id).maybeSingle();
  return NextResponse.json({ next: nextPathAfterSignIn(profile) });
}
