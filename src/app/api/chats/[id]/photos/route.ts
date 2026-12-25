import { randomUUID } from "node:crypto";
import { after, NextResponse } from "next/server";
import { MESSAGE_MAX } from "@/lib/messages/input";
import { loadCooldown, markRead } from "@/lib/messages/load";
import { parseReplyTo, sendFailure } from "@/lib/messages/send";
import { MESSAGE_COLUMNS, toMessageView, type MessageRow } from "@/lib/messages/views";
import { NUDITY_ERROR, prepareImages, removeImages } from "@/lib/posts/create";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { notifyNewMessage } from "@/lib/push/notify";
import { allow } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient } from "@/lib/supabase/server";

const BUCKET = "chat-media";
const NUDITY = "That photo can't be sent. SlydThru doesn't allow nudity.";
const SCAN_DOWN = "Couldn't check that photo right now, so it wasn't sent. Try again in a few minutes.";
const UPLOAD_FAILED = "Couldn't send that photo. Check your connection and try again.";
const LIMIT_ERROR = "You've sent 20 photos in the last hour. Try again later.";

type Fields = { file: File; caption: string | null; replyTo: string | null };

function readFields(form: FormData): Fields | string {
  const file = form.get("photo");
  if (!(file instanceof File)) return "Pick a photo first.";
  const rawCaption = form.get("body");
  const caption = typeof rawCaption === "string" ? rawCaption.trim() : "";
  if (caption.length > MESSAGE_MAX) return `Messages are ${MESSAGE_MAX} characters or less.`;
  const replyTo = parseReplyTo(form.get("replyTo"));
  if (replyTo === undefined) return "That reply isn't valid.";
  return { file, caption: caption || null, replyTo };
}

/**
 * §9 /chats/[id] image attach. §10 media pipeline: magic bytes → EXIF strip →
 * nudity scan, then a private bucket. A scan that can't run sends nothing (fail closed).
 * The photo is deleted 24h later (migration 13, 19).
 */
export async function POST(req: Request, ctx: IdContext) {
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;
  const form = await req.formData().catch(() => null);
  const fields = form ? readFields(form) : "That request isn't valid.";
  if (typeof fields === "string") return fail(fields, 400);
  if (!(await allow("chatPhoto", [guard.userId]))) return fail(LIMIT_ERROR, 429);
  if (!(await allow("message", [guard.userId]))) return fail("You've sent 100 messages in the last hour. Try again later.", 429);

  const supabase = await createUserClient();
  // SECURITY: membership and cooldown first, so outsiders never cost a scan or an upload.
  const { data: conv } = await supabase.from("conversations").select("id").eq("id", guard.id).maybeSingle();
  if (!conv) return fail("Not found.", 404);
  const cooldown = await loadCooldown(supabase, guard.userId);
  if (cooldown) return fail(cooldown, 403);

  const prepared = await prepareImages([fields.file]);
  if (!prepared.ok) return fail(prepared.error === NUDITY_ERROR ? NUDITY : prepared.error, 400);
  if (prepared.held) return fail(SCAN_DOWN, 503);

  // SECURITY: the path names this chat and the sender; msg_insert only accepts that folder.
  const path = `${guard.id}/${guard.userId}/${randomUUID()}.jpg`;
  const admin = createAdminClient();
  const { error: uploadError } = await admin.storage.from(BUCKET)
    .upload(path, prepared.images[0], { contentType: "image/jpeg", upsert: false });
  if (uploadError) {
    console.error("chat photo upload failed", { error: uploadError.message });
    return fail(UPLOAD_FAILED, 500);
  }

  const { data, error } = await supabase.from("messages")
    .insert({ conversation_id: guard.id, sender_id: guard.userId, body: fields.caption, media_path: path, reply_to_id: fields.replyTo })
    .select(MESSAGE_COLUMNS).single<MessageRow>();
  if (error || !data) {
    await removeImages(admin, BUCKET, [path]);
    return sendFailure(supabase, guard.userId, error);
  }
  await markRead(supabase, guard.id);
  after(() => notifyNewMessage(guard.id, guard.userId));
  return NextResponse.json({ message: toMessageView(data, guard.userId, new Date()) }, { status: 201 });
}
