import "server-only";
import { notFound, redirect } from "next/navigation";
import type { NextResponse } from "next/server";
import { getAccount } from "@/lib/auth/account";
import { fail } from "@/lib/posts/engagement-route";
import { isSameOrigin } from "@/lib/security/origin";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient } from "@/lib/supabase/server";

type AdminState =
  | { kind: "none" }
  | { kind: "needs_mfa"; userId: string }
  | { kind: "ok"; userId: string; displayName: string };

/** Is the signed-in user an admin, and has this session passed TOTP (AAL2)? */
export async function getAdminState(): Promise<AdminState> {
  // SECURITY: auth required — resolve the user before anything else (§10)
  const { user, profile } = await getAccount();
  if (!user || profile?.status !== "active") return { kind: "none" };
  // SECURITY: the admins table has no RLS policies; only the service role can read it (migration 11)
  const { data: row } = await createAdminClient()
    .from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!row) return { kind: "none" };
  // SECURITY: 2FA mandatory for admins (§9, §10) — the session must be AAL2
  const supabase = await createUserClient();
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") return { kind: "needs_mfa", userId: user.id };
  return { kind: "ok", userId: user.id, displayName: profile.display_name };
}

/** For /admin pages: non-admins get a 404, admins without TOTP go to /admin/mfa. */
export async function requireAdminPage(): Promise<{ userId: string; displayName: string }> {
  const state = await getAdminState();
  if (state.kind === "none") notFound();
  if (state.kind === "needs_mfa") redirect("/admin/mfa");
  return state;
}

type Guard = { ok: true; userId: string } | { ok: false; res: NextResponse };

/** For /api/admin routes: same-origin, admin, and AAL2 unless needsMfa is false (the MFA route itself). */
export async function guardAdminRequest(req: Request, { needsMfa = true } = {}): Promise<Guard> {
  // SECURITY: CSRF — state-changing routes require a same-origin request (§10)
  if (req.method !== "GET" && !isSameOrigin(req)) return { ok: false, res: fail("Forbidden.", 403) };
  const state = await getAdminState();
  if (state.kind === "none") return { ok: false, res: fail("Not found.", 404) };
  if (state.kind === "needs_mfa" && needsMfa) {
    return { ok: false, res: fail("Confirm your authenticator code first.", 401) };
  }
  return { ok: true, userId: state.userId };
}
