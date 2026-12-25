import { NextResponse } from "next/server";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { EXPO_TOKEN_PATTERN, parseExpoRegistration } from "@/lib/push/expo-token";
import { allow } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient } from "@/lib/supabase/server";

/** Newest installs win; older ones beyond this are dropped. */
const MAX_INSTALLS = 10;

/** Saves this phone's Expo push token for the signed-in student (migration 32). */
export async function POST(req: Request) {
  const session = await guardSession(req);
  if (!session.ok) return session.res;
  const reg = parseExpoRegistration(await req.json().catch(() => null));
  if (!reg) return fail("This phone can't receive SlydThru notifications.", 400);
  if (!(await allow("push", [session.userId]))) return fail("Too many tries today. Try again tomorrow.", 429);

  // SECURITY: ownership — user_id comes from the session. Service role because a phone
  // someone else signed in on before must move to this account. Never log the token (§10).
  const admin = createAdminClient();
  const { error } = await admin.from("push_tokens")
    .upsert({ user_id: session.userId, ...reg, created_at: new Date().toISOString() }, { onConflict: "token" });
  if (error) {
    console.error("expo push register failed", { code: error.code });
    return fail("Couldn't turn on notifications. Try again.", 500);
  }

  const { data: installs } = await admin.from("push_tokens").select("id")
    .eq("user_id", session.userId).order("created_at", { ascending: false });
  const extra = (installs ?? []).slice(MAX_INSTALLS).map((d: { id: string }) => d.id);
  if (extra.length > 0) await admin.from("push_tokens").delete().in("id", extra);
  return NextResponse.json({ ok: true }, { status: 201 });
}

/** Forgets this phone (on turning notifications off, on log out, or before deleting the account). */
export async function DELETE(req: Request) {
  const session = await guardSession(req);
  if (!session.ok) return session.res;
  const body = (await req.json().catch(() => null)) as { token?: unknown } | null;
  if (typeof body?.token !== "string" || !EXPO_TOKEN_PATTERN.test(body.token)) return fail("Bad request.", 400);
  // SECURITY: user client — RLS (push_tokens_delete_own) only removes this student's own rows.
  await (await createUserClient()).from("push_tokens").delete().eq("token", body.token);
  return NextResponse.json({ ok: true });
}
