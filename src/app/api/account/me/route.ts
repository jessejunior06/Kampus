import { NextResponse } from "next/server";
import { getAccount } from "@/lib/auth/account";
import { accountSummary } from "@/lib/auth/app-session";

export const dynamic = "force-dynamic";

/** The signed-in person's own account state, so the app knows which screen to show. */
export async function GET() {
  // SECURITY: auth required — resolve the user before anything else (§10)
  const { user, profile } = await getAccount();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  return NextResponse.json(accountSummary(profile), { headers: { "Cache-Control": "no-store" } });
}
