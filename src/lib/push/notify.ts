import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  pushForAccepted, pushForAdded, pushForFriends, pushForHandover, pushForMessage, pushForRequest, pushForVerification,
  type PushPayload,
} from "./copy";
import { sendPush, vapidFromEnv } from "./send";

// Every id here comes from a row the route just wrote or read under RLS, never
// from the client. Each function swallows its own errors: a push that fails
// must never turn a sent message into an error for the sender.

type Admin = ReturnType<typeof createAdminClient>;

async function run(label: string, work: (admin: Admin) => Promise<{ to: string[]; payload: PushPayload } | null>) {
  if (!vapidFromEnv()) return;
  try {
    const admin = createAdminClient();
    const job = await work(admin);
    if (job) await sendPush(admin, job.to, job.payload);
  } catch (err) {
    console.error("push notify failed", { label, error: err instanceof Error ? err.name : "unknown" });
  }
}

async function displayName(admin: Admin, userId: string): Promise<string> {
  const { data } = await admin.from("profiles").select("display_name").eq("id", userId).maybeSingle<{ display_name: string }>();
  return data?.display_name ?? "Someone";
}

async function postTitle(admin: Admin, postId: string | null): Promise<string | null> {
  if (!postId) return null;
  const { data } = await admin.from("posts").select("title").eq("id", postId).eq("status", "published")
    .maybeSingle<{ title: string }>();
  return data?.title ?? null;
}

/** Everyone else in the chat who hasn't muted it. */
export function notifyNewMessage(conversationId: string, senderId: string) {
  return run("message", async (admin) => {
    const { data: members } = await admin.from("conversation_members").select("user_id")
      .eq("conversation_id", conversationId).eq("is_muted", false).neq("user_id", senderId);
    const to = (members ?? []).map((m: { user_id: string }) => m.user_id);
    if (to.length === 0) return null;
    const { data: conv } = await admin.from("conversations").select("post_id").eq("id", conversationId)
      .maybeSingle<{ post_id: string | null }>();
    return { to, payload: pushForMessage(await displayName(admin, senderId), await postTitle(admin, conv?.post_id ?? null), conversationId) };
  });
}

export function notifyNewRequest(toUserId: string, fromUserId: string, postId: string) {
  return run("request", async (admin) => ({
    to: [toUserId],
    payload: pushForRequest(await displayName(admin, fromUserId), await postTitle(admin, postId)),
  }));
}

/** Tells whoever sent the request that it was accepted. */
export function notifyRequestAccepted(requestId: string, conversationId: string) {
  return run("accepted", async (admin) => {
    const { data: req } = await admin.from("message_requests").select("from_user_id, to_user_id").eq("id", requestId)
      .maybeSingle<{ from_user_id: string; to_user_id: string }>();
    if (!req) return null;
    return { to: [req.from_user_id], payload: pushForAccepted(await displayName(admin, req.to_user_id), conversationId) };
  });
}

/** Tells the buyer the seller confirmed. Ids come from confirm_handover_*() just now. */
export function notifyHandoverConfirmed(buyerId: string, handoverId: string, postId: string) {
  return run("handover", async (admin) => ({ to: [buyerId], payload: pushForHandover(await postTitle(admin, postId), handoverId) }));
}

export function notifyVerification(userId: string, decision: "approve" | "reject") {
  return run("verification", async () => ({ to: [userId], payload: pushForVerification(decision) }));
}

/**
 * Someone added `toUserId` (migration 21). With a conversation id they're now friends:
 * the other person is told they were added back and the chat opens.
 */
export function notifyAdded(toUserId: string, fromUserId: string, friendsConversationId: string | null) {
  return run("add", async (admin) => {
    const { data } = await admin.from("profiles").select("display_name, username").eq("id", fromUserId)
      .maybeSingle<{ display_name: string; username: string | null }>();
    const name = data?.display_name ?? "Someone";
    const payload = friendsConversationId
      ? pushForFriends(name, friendsConversationId)
      : pushForAdded(name, data?.username ?? null);
    return { to: [toUserId], payload };
  });
}
