import { NextResponse } from "next/server";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { parseSubscription } from "@/lib/push/subscription";
import { allow } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient } from "@/lib/supabase/server";

/** Newest devices win; older ones beyond this are dropped. */
const MAX_DEVICES = 10;
const BAD_SUBSCRIPTION = "This browser can't receive SlydThru notifications.";

/** Saves this browser's push subscription for the signed-in student. */
export async function POST(req: Request) {
  const session = await guardSession(req);
  if (!session.ok) return session.res;
  const sub = parseSubscription(await req.json().catch(() => null));
  if (!sub) return fail(BAD_SUBSCRIPTION, 400);
  if (!(await allow("push", [session.userId]))) return fail("Too many tries today. Try again tomorrow.", 429);

  // SECURITY: ownership — user_id comes from the session. Service role because a
  // browser that someone else signed in on before must move to this account.
  const admin = createAdminClient();
  const { error } = await admin.from("push_subscriptions")
    .upsert({ user_id: session.userId, ...sub, created_at: new Date().toISOString() }, { onConflict: "endpoint" });
  if (error) {
    console.error("push subscribe failed", { code: error.code });
    return fail("Couldn't turn on notifications. Try again.", 500);
  }

  const { data: devices } = await admin.from("push_subscriptions").select("id")
    .eq("user_id", session.userId).order("created_at", { ascending: false });
  const extra = (devices ?? []).slice(MAX_DEVICES).map((d: { id: string }) => d.id);
  if (extra.length > 0) await admin.from("push_subscriptions").delete().in("id", extra);
  return NextResponse.json({ ok: true }, { status: 201 });
}

/** Forgets this browser (on turning notifications off, or on log out). */
export async function DELETE(req: Request) {
  const session = await guardSession(req);
  if (!session.ok) return session.res;
  const payload = await req.json().catch(() => null);
  if (typeof payload?.endpoint !== "string" || payload.endpoint.length > 1000) return fail("Bad request.", 400);
  // SECURITY: user client — RLS (push_delete_own) only removes this student's own rows.
  await (await createUserClient()).from("push_subscriptions").delete().eq("endpoint", payload.endpoint);
  return NextResponse.json({ ok: true });
}
