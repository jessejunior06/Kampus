import { after, NextResponse } from "next/server";
import { MESSAGE_GENERIC_ERROR, messageErrorMessage, parseNote } from "@/lib/messages/input";
import { loadCooldown, loadRequestTarget } from "@/lib/messages/load";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { isUuid } from "@/lib/posts/input";
import { notifyNewRequest } from "@/lib/push/notify";
import { closedMessage } from "@/lib/board/kinds";
import { toPostKind } from "@/lib/posts/input";
import { allow } from "@/lib/rate-limit";
import { createUserClient } from "@/lib/supabase/server";

const LIMIT_ERROR = "You've sent 20 requests today. Try again tomorrow.";
const GONE_ERROR = "This post isn't available.";

/** The mobile app's "send a request" screen (§9 /chats/new?post=ID): the post, its seller, and any earlier request. */
export async function GET(req: Request) {
  // SECURITY: auth required — resolve the user before anything else (§10)
  const session = await guardSession(req);
  if (!session.ok) return session.res;
  const postId = new URL(req.url).searchParams.get("post");
  if (!isUuid(postId)) return fail(GONE_ERROR, 404);
  try {
    // SECURITY: user client only — RLS hides posts this viewer can't see (§6)
    const supabase = await createUserClient();
    const [target, cooldown] = await Promise.all([loadRequestTarget(supabase, session.userId, postId), loadCooldown(supabase, session.userId)]);
    if (!target) return fail(GONE_ERROR, 404);
    return NextResponse.json({ target, cooldown }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("request target failed", { error: err instanceof Error ? err.message : "unknown" });
    return fail("Couldn't load that. Check your connection and try again.", 500);
  }
}

/** Sends a message request to the author of a post. Rules: §7 cooldown, migration 8. */
export async function POST(req: Request) {
  const session = await guardSession(req);
  if (!session.ok) return session.res;

  const payload = await req.json().catch(() => null);
  if (!isUuid(payload?.postId)) return fail(GONE_ERROR, 404);
  const parsed = parseNote(payload?.note);
  if (!parsed.ok) return fail(parsed.error, 400);
  if (!(await allow("request", [session.userId]))) return fail(LIMIT_ERROR, 429);

  const supabase = await createUserClient();
  // SECURITY: IDOR — the recipient is the post's author as RLS returns it, never a client-supplied id (§10)
  const { data: post } = await supabase.from("posts").select("author_id, sale_state, kind")
    .eq("id", payload.postId).eq("status", "published").maybeSingle<{ author_id: string; sale_state: string; kind: string }>();
  if (!post) return fail(GONE_ERROR, 404);
  if (post.sale_state === "sold") return fail(closedMessage(toPostKind(post.kind)), 409);
  if (post.author_id === session.userId) return fail("This is your own post.", 400);

  // SECURITY: ownership — from_user_id comes from the session (§10)
  const { error } = await supabase.from("message_requests").insert({
    from_user_id: session.userId, to_user_id: post.author_id, post_id: payload.postId, context_label: parsed.note,
  });
  if (!error) {
    after(() => notifyNewRequest(post.author_id, session.userId, payload.postId));
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  if (error.message.includes("cooldown")) {
    return fail((await loadCooldown(supabase, session.userId)) ?? MESSAGE_GENERIC_ERROR, 403);
  }
  const message = messageErrorMessage(error.message);
  // SECURITY: never log the note (§10) — the error code is enough.
  if (message === MESSAGE_GENERIC_ERROR) console.error("message request failed", { code: error.code });
  return fail(message, message === MESSAGE_GENERIC_ERROR ? 500 : 400);
}
