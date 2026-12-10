import { after, NextResponse } from "next/server";
import { MESSAGE_GENERIC_ERROR, messageErrorMessage, parseMessage } from "@/lib/messages/input";
import { loadCooldown, loadMessagesSince, markRead } from "@/lib/messages/load";
import { toMessageView } from "@/lib/messages/views";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { notifyNewMessage } from "@/lib/push/notify";
import { allow } from "@/lib/rate-limit";
import { createUserClient } from "@/lib/supabase/server";

const LIMIT_ERROR = "You've sent 100 messages in the last hour. Try again later.";

/** Messages newer than ?after=ISO (the 5-second poll). Also marks the chat read. */
export async function GET(req: Request, ctx: IdContext) {
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;
  const after = new URL(req.url).searchParams.get("after") ?? "";
  if (Number.isNaN(Date.parse(after))) return fail("Bad request.", 400);

  const supabase = await createUserClient();
  // SECURITY: RLS (msg_read) returns nothing for conversations this user isn't in
  const messages = await loadMessagesSince(supabase, guard.userId, guard.id, new Date(after).toISOString());
  await markRead(supabase, guard.id);
  return NextResponse.json({ messages });
}

/** Sends a text message. Rules: migration 8 (membership, blocks, cooldown, links, 100/hour). */
export async function POST(req: Request, ctx: IdContext) {
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;

  const payload = await req.json().catch(() => null);
  const parsed = parseMessage(payload?.body);
  if (!parsed.ok) return fail(parsed.error, 400);
  if (!(await allow("message", [guard.userId]))) return fail(LIMIT_ERROR, 429);

  const supabase = await createUserClient();
  // SECURITY: ownership — sender_id comes from the session; RLS checks membership (§10)
  const { data, error } = await supabase.from("messages")
    .insert({ conversation_id: guard.id, sender_id: guard.userId, body: parsed.body })
    .select("id, body, sender_id, created_at").single();
  if (error || !data) {
    const msg = error?.message ?? "";
    if (msg.includes("cooldown")) return fail((await loadCooldown(supabase, guard.userId)) ?? MESSAGE_GENERIC_ERROR, 403);
    const message = messageErrorMessage(msg);
    // SECURITY: never log message bodies (§10) — the error code is enough.
    if (message === MESSAGE_GENERIC_ERROR) console.error("message send failed", { code: error?.code });
    return fail(message, message === MESSAGE_GENERIC_ERROR ? 500 : 400);
  }
  await markRead(supabase, guard.id);
  after(() => notifyNewMessage(guard.id, guard.userId));
  return NextResponse.json({ message: toMessageView(data, guard.userId, new Date()) }, { status: 201 });
}
