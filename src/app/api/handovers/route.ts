import { NextResponse } from "next/server";
import { newHandoverSecret } from "@/lib/handover/codes";
import { createError } from "@/lib/handover/input";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { isUuid } from "@/lib/posts/input";
import { allow } from "@/lib/rate-limit";
import { createUserClient } from "@/lib/supabase/server";

const GENERIC_ERROR = "Couldn't make a code. Check your connection and try again.";

/**
 * §9 /handover/new: the buyer's QR (raw token) and 6-digit fallback, valid 15 minutes.
 * The database checks the post, the accepted request and blocks (migration 18).
 * SECURITY: only hashes are stored; the token and code are never logged (§10).
 */
export async function POST(req: Request) {
  const guard = await guardSession(req);
  if (!guard.ok) return guard.res;
  const body = (await req.json().catch(() => null)) as { postId?: unknown } | null;
  const postId = body?.postId;
  if (!isUuid(postId)) return fail("That request isn't valid.", 400);
  if (!(await allow("handover", [guard.userId]))) return fail("Too many codes in the last hour. Wait a while and try again.", 429);

  const secret = newHandoverSecret();
  // SECURITY: ownership — create_handover() takes the buyer from auth.uid(), never the client
  const { data, error } = await (await createUserClient())
    .rpc("create_handover", { p_post_id: postId, p_token_hash: secret.tokenHash, p_code_hash: secret.codeHash })
    .single<{ id: string; expires_at: string }>();
  if (error || !data) {
    const reason = createError(error?.message ?? "");
    if (!reason) console.error("handover create failed", { code: error?.code });
    return fail(reason ?? GENERIC_ERROR, reason ? 400 : 500);
  }
  return NextResponse.json(
    { id: data.id, token: secret.token, code: secret.code, expiresAt: data.expires_at },
    { status: 201, headers: { "cache-control": "no-store" } },
  );
}
