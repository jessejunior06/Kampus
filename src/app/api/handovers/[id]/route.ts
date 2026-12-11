import { NextResponse } from "next/server";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { createUserClient } from "@/lib/supabase/server";

/** Polled by the buyer's QR screen: has the seller confirmed yet? */
export async function GET(req: Request, ctx: IdContext) {
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;
  // SECURITY: RLS (handovers_read) — only the buyer and seller see the row; no hashes (migration 18)
  const { data, error } = await (await createUserClient()).from("handovers")
    .select("confirmed_at, expires_at").eq("id", guard.id)
    .maybeSingle<{ confirmed_at: string | null; expires_at: string }>();
  if (error) {
    console.error("handover status failed", { code: error.code });
    return fail("Couldn't check. Trying again.", 500);
  }
  if (!data) return fail("Not found.", 404);
  return NextResponse.json(
    { confirmedAt: data.confirmed_at, expiresAt: data.expires_at },
    { headers: { "cache-control": "no-store" } },
  );
}
