import "server-only";
import type { NextResponse } from "next/server";
import { getAccount, type OwnProfile } from "@/lib/auth/account";
import { fail } from "@/lib/posts/engagement-route";
import { isSameOrigin } from "@/lib/security/origin";

type Guard = { ok: true; userId: string; profile: OwnProfile } | { ok: false; res: NextResponse };

/**
 * Signed in with a profile, whatever its status. For account routes a suspended or
 * deleting user still needs (delete, restore, download, enter a 2FA code).
 */
export async function guardSignedIn(req: Request): Promise<Guard> {
  // SECURITY: CSRF — state-changing routes require a same-origin request (§10)
  if (req.method !== "GET" && !isSameOrigin(req)) return { ok: false, res: fail("Forbidden.", 403) };
  // SECURITY: auth required — resolve the user before anything else (§10)
  const { user, profile } = await getAccount();
  if (!user) return { ok: false, res: fail("Sign in first.", 401) };
  if (!profile) return { ok: false, res: fail("Finish setting up your account first.", 403) };
  return { ok: true, userId: user.id, profile };
}
