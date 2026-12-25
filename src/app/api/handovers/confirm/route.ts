import { after, NextResponse } from "next/server";
import { confirmError, parseConfirmInput, type ConfirmStatus } from "@/lib/handover/input";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { notifyHandoverConfirmed } from "@/lib/push/notify";
import { allow } from "@/lib/rate-limit";
import { createUserClient } from "@/lib/supabase/server";

type Result = { status: ConfirmStatus; handover_id?: string; buyer_id?: string; post_id?: string };

/**
 * §9 /handover/scan: the seller confirms with the scanned token or the 6-digit code.
 * Single-use, 15-minute expiry, seller-only and the wrong-code cap live in the
 * database (migration 18). SECURITY: never log the token or code (§10).
 */
export async function POST(req: Request) {
  const guard = await guardSession(req);
  if (!guard.ok) return guard.res;
  const input = parseConfirmInput(await req.json().catch(() => null));
  if (!input) return fail("That isn't a SlydThru code. Scan the QR or type the 6 digits.", 400);
  if (!(await allow("handoverConfirm", [guard.userId]))) return fail("Too many tries. Wait a while and try again.", 429);

  const supabase = await createUserClient();
  const { data, error } = input.kind === "token"
    ? await supabase.rpc("confirm_handover_token", { p_token: input.token })
    : await supabase.rpc("confirm_handover_code", { p_code: input.code });
  if (error || !data) {
    console.error("handover confirm failed", { code: error?.code });
    return fail("Couldn't confirm. Check your connection and try again.", 500);
  }

  const result = data as Result;
  if (result.status !== "confirmed") {
    if (result.status === "already" && result.handover_id) {
      return NextResponse.json({ id: result.handover_id, already: true });
    }
    return fail(confirmError(result.status), result.status === "too_many" ? 429 : 400);
  }
  const { handover_id: id, buyer_id: buyerId, post_id: postId } = result;
  if (id && buyerId && postId) after(() => notifyHandoverConfirmed(buyerId, id, postId));
  return NextResponse.json({ id });
}
