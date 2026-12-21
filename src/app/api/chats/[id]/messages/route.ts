import { after, NextResponse } from "next/server";
import { parseMessage } from "@/lib/messages/input";
import { isMember, loadChatExtras, loadMessagesSince, markRead } from "@/lib/messages/load";
import { clearTyping, otherIsTyping } from "@/lib/messages/typing";
import { parseReplyTo, sendFailure } from "@/lib/messages/send";
import { MESSAGE_COLUMNS, toMessageView, type MessageRow } from "@/lib/messages/views";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { notifyNewMessage } from "@/lib/push/notify";
import { allow } from "@/lib/rate-limit";
import { createUserClient } from "@/lib/supabase/server";

const LIMIT_ERROR = "You've sent 100 messages in the last hour. Try again later.";

/**
 * The chat poll: messages newer than ?after=ISO, the chat's reactions, when the other
 * person last read it, and whether they're typing (migration 29). Also marks the chat read.
 */
export async function GET(req: Request, ctx: IdContext) {
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;
  const after = new URL(req.url).searchParams.get("after") ?? "";
  if (Number.isNaN(Date.parse(after))) return fail("Bad request.", 400);

  const supabase = await createUserClient();
  // SECURITY: RLS (msg_read) returns nothing for conversations this user isn't in
  const [messages, extras, member, typing] = await Promise.all([
    loadMessagesSince(supabase, guard.userId, guard.id, new Date(after).toISOString()),
    loadChatExtras(supabase, guard.userId, guard.id),
    isMember(supabase, guard.userId, guard.id),
    otherIsTyping(guard.id, guard.userId),
  ]);
  if (!member) return fail("Not found.", 404);
  await markRead(supabase, guard.id);
  return NextResponse.json({ messages, ...extras, typing });
}

/** Sends a text message. Rules: migration 8 (membership, blocks, cooldown, links, 100/hour). */
export async function POST(req: Request, ctx: IdContext) {
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;

  const payload = await req.json().catch(() => null);
  const parsed = parseMessage(payload?.body);
  if (!parsed.ok) return fail(parsed.error, 400);
  const replyTo = parseReplyTo(payload?.replyTo);
  if (replyTo === undefined) return fail("That reply isn't valid.", 400);
  if (!(await allow("message", [guard.userId]))) return fail(LIMIT_ERROR, 429);

  const supabase = await createUserClient();
  // SECURITY: ownership — sender_id comes from the session; RLS checks membership (§10).
  // The messages_prepare trigger checks the reply is in this chat (migration 19).
  const { data, error } = await supabase.from("messages")
    .insert({ conversation_id: guard.id, sender_id: guard.userId, body: parsed.body, reply_to_id: replyTo })
    .select(MESSAGE_COLUMNS).single<MessageRow>();
  if (error || !data) return sendFailure(supabase, guard.userId, error);
  await markRead(supabase, guard.id);
  after(async () => {
    await clearTyping(guard.id, guard.userId);
    await notifyNewMessage(guard.id, guard.userId);
  });
  return NextResponse.json({ message: toMessageView(data, guard.userId, new Date()) }, { status: 201 });
}
