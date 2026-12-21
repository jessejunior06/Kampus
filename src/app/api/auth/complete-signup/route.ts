import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOrigin } from "@/lib/security/origin";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient, getRequestUser } from "@/lib/supabase/server";
import { checkAge } from "@/lib/signup/age";
import { checkEmail, hashFingerprint } from "@/lib/signup/guards";
import { checkUsername, usernameDbError } from "@/lib/profile/username";
import { registerDevice } from "@/lib/signup/register-device";

const UNIQUE_VIOLATION = "23505";

const Body = z.object({
  displayName: z.string().trim().min(2).max(40),
  username: z.string().max(64),
  campusId: z.uuid(),
  visitorId: z.string().min(1).max(128),
  dateOfBirth: z.string().max(10),
});

/** After the email OTP is verified: create the Tier 0 profile and run §4 checks. */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  // SECURITY: auth required — resolve the user before anything else (§10)
  const supabase = await createUserClient();
  const user = await getRequestUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Check your name and campus." }, { status: 400 });
  }
  const { displayName, campusId, visitorId, dateOfBirth } = parsed.data;

  // SECURITY: input validation — username format, no phone numbers or links, reserved names (also a DB check)
  const username = checkUsername(parsed.data.username);
  if (!username.ok) return NextResponse.json({ error: username.error }, { status: 400 });

  // SECURITY: 18+ (§12). Checked here and never stored or logged.
  const age = checkAge(dateOfBirth);
  if (!age.ok) return NextResponse.json({ error: age.error }, { status: 400 });

  // SECURITY: disposable-email blocklist (§4), again. Supabase can't switch off
  // password signup, so an account may exist that never passed /api/auth/otp.
  const email = checkEmail(user.email ?? "");
  if (!email.ok) return NextResponse.json({ error: email.error }, { status: 400 });

  const admin = createAdminClient();
  const { error } = await admin
    .from("profiles")
    .insert({ id: user.id, display_name: displayName, username: username.username, campus_id: campusId });
  if (error) {
    const usernameError = usernameDbError(error);
    if (usernameError) return NextResponse.json({ error: usernameError }, { status: 409 });
    if (error.code === UNIQUE_VIOLATION) {
      return NextResponse.json(
        { error: "That name is already taken on your campus, or your profile already exists." },
        { status: 409 },
      );
    }
    console.error("profile insert failed", { userId: user.id, error });
    return NextResponse.json({ error: "Couldn't create your profile. Try again." }, { status: 500 });
  }

  const { suspended } = await registerDevice(admin, user.id, hashFingerprint(visitorId));
  return NextResponse.json({ status: suspended ? "suspended" : "active" });
}
