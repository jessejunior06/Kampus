import { NextResponse } from "next/server";
import { passkeyVerifySchema, readSmallJson } from "@/lib/auth/passkey";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { allow } from "@/lib/rate-limit";
import { describeDevice } from "@/lib/settings/devices";
import { createUserClient } from "@/lib/supabase/server";

const GENERIC_ERROR = "Couldn't set up biometric sign-in. Try again.";

type Client = Awaited<ReturnType<typeof createUserClient>>;
type Credential = Parameters<Client["auth"]["passkey"]["verifyRegistration"]>[0]["credential"];

/**
 * §9 "Biometric sign-in": adds a passkey for this device in two steps.
 * { step: "start" } returns the browser's options; { step: "verify", challengeId, credential }
 * saves it. Runs on the server so the session never leaves its httpOnly cookie (§10).
 */
export async function POST(req: Request) {
  const guard = await guardSession(req);
  if (!guard.ok) return guard.res;
  const body = await readSmallJson(req);
  if (!(await allow("sessions", [guard.userId]))) return fail("Too many changes today. Try again tomorrow.", 429);
  const supabase = await createUserClient();

  if ((body as { step?: unknown } | null)?.step === "start") {
    const { data, error } = await supabase.auth.passkey.startRegistration();
    if (error || !data) {
      console.error("passkey registration start failed", { code: error?.code });
      return fail(GENERIC_ERROR, 500);
    }
    return NextResponse.json({ challengeId: data.challenge_id, options: data.options });
  }

  const parsed = passkeyVerifySchema.safeParse(body);
  if (!parsed.success) return fail("That request isn't valid.", 400);
  const { data, error } = await supabase.auth.passkey.verifyRegistration({
    challengeId: parsed.data.challengeId,
    credential: parsed.data.credential as unknown as Credential,
  });
  if (error || !data) {
    console.error("passkey registration verify failed", { code: error && "code" in error ? error.code : undefined });
    return fail(GENERIC_ERROR, 400);
  }
  // Name it after the device so the list reads "Chrome on Android", not an id.
  await supabase.auth.passkey.update({ passkeyId: data.id, friendlyName: describeDevice(req.headers.get("user-agent")) });
  return NextResponse.json({ ok: true });
}

/** Removes one of your passkeys. */
export async function DELETE(req: Request) {
  const guard = await guardSession(req);
  if (!guard.ok) return guard.res;
  const body = (await req.json().catch(() => null)) as { id?: unknown } | null;
  const id = body?.id;
  if (typeof id !== "string" || id.length === 0 || id.length > 128) return fail("That request isn't valid.", 400);
  if (!(await allow("sessions", [guard.userId]))) return fail("Too many changes today. Try again tomorrow.", 429);
  // SECURITY: ownership — Supabase only deletes passkeys of the signed-in user
  const { error } = await (await createUserClient()).auth.passkey.delete({ passkeyId: id });
  if (error) {
    console.error("passkey delete failed", { code: "code" in error ? error.code : undefined });
    return fail("Couldn't remove that. Try again.", 500);
  }
  return NextResponse.json({ ok: true });
}
