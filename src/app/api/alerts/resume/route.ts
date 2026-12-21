import { NextResponse } from "next/server";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { createUserClient } from "@/lib/supabase/server";

/** Turns paused alerts back on (migration 30). Only ever the caller's own. */
export async function POST(req: Request) {
  const session = await guardSession(req);
  if (!session.ok) return session.res;
  const { error } = await (await createUserClient()).rpc("resume_search_alerts");
  if (error) {
    console.error("alert resume failed", { code: error.code });
    return fail("Couldn't turn them back on. Check your connection and try again.", 500);
  }
  return NextResponse.json({ ok: true });
}
