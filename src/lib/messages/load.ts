import "server-only";
import { isBoardKind, toPostKind, type PostKind } from "@/lib/posts/input";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";
import { avatarUrl } from "@/lib/profile/avatar";
import { coverUrl, toPrice } from "@/lib/feed/cards";
import { chatsBadge, cooldownMessage, memberSince } from "./input";
import { groupReactions, type ReactionRow, type ReactionView } from "./reactions";
import {
  MESSAGE_COLUMNS, toChatView, toMessageView, toRequestView,
  type ChatRow, type ChatView, type MessageRow, type MessageView, type RequestRow, type RequestView,
} from "./views";

// Every loader takes the signed-in user's client: RLS decides what they see (§6, migration 8).

const REQUEST_COLUMNS =
  "id, context_label, from:profiles!from_user_id(display_name, username, avatar_path, created_at, campus:campuses!campus_id(name)), post:posts!post_id(title)";
/** Most recent messages shown when a chat opens. Older ones aren't loaded. */
const MESSAGE_LIMIT = 100;
const REQUEST_LIMIT = 50;

function check(error: { message: string } | null, what: string) {
  if (error) throw new Error(`${what} failed: ${error.message}`);
}

/** The §9 "You can send messages in Xh" line, or null once the cooldown is over. */
export async function loadCooldown(supabase: SupabaseClient, userId: string): Promise<string | null> {
  const { data, error } = await supabase.from("profiles").select("can_send_messages_after").eq("id", userId)
    .maybeSingle<{ can_send_messages_after: string }>();
  check(error, "cooldown");
  return data ? cooldownMessage(new Date(data.can_send_messages_after), new Date()) : null;
}

/** Pending requests sent to this user, and their conversations. */
export async function loadInbox(
  supabase: SupabaseClient, userId: string,
): Promise<{ requests: RequestView[]; chats: ChatView[] }> {
  const [requests, chats] = await Promise.all([
    supabase.from("message_requests").select(REQUEST_COLUMNS)
      .eq("to_user_id", userId).eq("status", "pending")
      .order("created_at", { ascending: false }).limit(REQUEST_LIMIT).returns<RequestRow[]>(),
    supabase.rpc("chat_list"),
  ]);
  check(requests.error ?? chats.error, "inbox");
  const now = new Date();
  const url = serverEnv.supabaseUrl();
  return {
    requests: (requests.data ?? []).map((row) => ({ ...toRequestView(row), avatarUrl: avatarUrl(url, row.from?.avatar_path) })),
    chats: ((chats.data ?? []) as ChatRow[]).map((row) => ({ ...toChatView(row, userId, now), avatarUrl: avatarUrl(url, row.other_avatar) })),
  };
}

type TargetRow = {
  id: string; title: string; price_ghs: number | string | null; media: unknown; author_id: string; sale_state: string; kind: string;
  author: { display_name: string; avatar_path: string | null; created_at: string; campus: { name: string } | null } | null;
};

export type RequestTarget = {
  post: { id: string; title: string; priceGhs: number | null; imageUrl?: string };
  seller: { name: string; avatarUrl?: string; campus: string; memberSince: string };
  mine: boolean;
  /** Sold posts take no new requests (migration 24). */
  sold: boolean;
  /** A "Looking for" request: you're offering them what they asked for. */
  wanted: boolean;
  /** Migration 31: the board has its own wording for closed posts. */
  kind: PostKind;
  /** What already happened between this buyer and seller about this post. */
  existing: { status: string; conversationId: string | null } | null;
};

/** Everything /chats/new needs. Null when the post isn't visible to this user. */
export async function loadRequestTarget(
  supabase: SupabaseClient, userId: string, postId: string,
): Promise<RequestTarget | null> {
  const { data: post, error } = await supabase.from("posts")
    .select("id, title, price_ghs, media, author_id, sale_state, kind, author:profiles!author_id(display_name, avatar_path, created_at, campus:campuses!campus_id(name))")
    .eq("id", postId).eq("status", "published").maybeSingle<TargetRow>();
  check(error, "request target");
  if (!post) return null;

  const { data: request, error: reqError } = await supabase.from("message_requests").select("status")
    .eq("from_user_id", userId).eq("post_id", postId).maybeSingle<{ status: string }>();
  check(reqError, "request lookup");

  return {
    post: {
      id: post.id, title: post.title, priceGhs: toPrice(post.price_ghs),
      imageUrl: coverUrl(serverEnv.supabaseUrl(), post.media),
    },
    seller: {
      name: post.author?.display_name ?? "SlydThru seller",
      avatarUrl: avatarUrl(serverEnv.supabaseUrl(), post.author?.avatar_path),
      campus: post.author?.campus?.name ?? "Any campus",
      memberSince: post.author ? memberSince(post.author.created_at) : "",
    },
    mine: post.author_id === userId,
    sold: post.sale_state === "sold",
    wanted: post.kind === "wanted",
    kind: toPostKind(post.kind),
    existing: request
      ? { status: request.status, conversationId: request.status === "accepted" ? await findChat(supabase, postId, post.author_id) : null }
      : null,
  };
}

/** The conversation about this post that the other person is also in. */
async function findChat(supabase: SupabaseClient, postId: string, otherId: string): Promise<string | null> {
  const { data, error } = await supabase.from("conversations").select("id, conversation_members!inner(user_id)")
    .eq("post_id", postId).eq("conversation_members.user_id", otherId)
    .order("created_at", { ascending: false }).limit(1).maybeSingle<{ id: string }>();
  check(error, "chat lookup");
  return data?.id ?? null;
}

export type ChatHeader = {
  id: string;
  /** Null if the other person's account is gone. */
  otherId: string | null;
  otherName: string;
  otherUsername: string | null;
  otherAvatarUrl?: string;
  post: { id: string; title: string; priceGhs: number | null; /** The viewer wrote it: they scan handover codes. */ mine: boolean;
    /** Board posts (migration 31) have no handover. */ board: boolean } | null;
};

type ConversationRow = {
  id: string;
  post: { id: string; title: string; price_ghs: number | string | null; author_id: string; kind: string } | null;
};

/** One conversation and its latest messages. Null when this user isn't a member. */
export async function loadConversation(
  supabase: SupabaseClient, userId: string, conversationId: string,
): Promise<{ header: ChatHeader; messages: MessageView[] } | null> {
  const { data: conv, error } = await supabase.from("conversations")
    .select("id, post:posts!post_id(id, title, price_ghs, author_id, kind)").eq("id", conversationId)
    .maybeSingle<ConversationRow>();
  check(error, "conversation");
  if (!conv) return null;

  const [other, messages] = await Promise.all([
    supabase.from("conversation_members").select("user_id, profile:profiles!user_id(display_name, username, avatar_path)")
      .eq("conversation_id", conversationId).neq("user_id", userId)
      .maybeSingle<{ user_id: string; profile: { display_name: string; username: string | null; avatar_path: string | null } | null }>(),
    supabase.from("messages").select(MESSAGE_COLUMNS).eq("conversation_id", conversationId)
      .order("created_at", { ascending: false }).limit(MESSAGE_LIMIT).returns<MessageRow[]>(),
  ]);
  check(other.error ?? messages.error, "conversation");

  const now = new Date();
  return {
    header: {
      id: conv.id,
      otherId: other.data?.user_id ?? null,
      otherName: other.data?.profile?.display_name ?? "SlydThru student",
      otherUsername: other.data?.profile?.username ?? null,
      otherAvatarUrl: avatarUrl(serverEnv.supabaseUrl(), other.data?.profile?.avatar_path),
      post: conv.post
        ? { id: conv.post.id, title: conv.post.title, priceGhs: toPrice(conv.post.price_ghs), mine: conv.post.author_id === userId, board: isBoardKind(conv.post.kind) }
        : null,
    },
    messages: [...(messages.data ?? [])].reverse().map((row) => toMessageView(row, userId, now)),
  };
}

/** Messages newer than `after` (oldest first), for the 5-second poll. Empty for non-members (RLS). */
export async function loadMessagesSince(
  supabase: SupabaseClient, userId: string, conversationId: string, after: string,
): Promise<MessageView[]> {
  const { data, error } = await supabase.from("messages").select(MESSAGE_COLUMNS)
    .eq("conversation_id", conversationId).gt("created_at", after)
    .order("created_at", { ascending: true }).limit(MESSAGE_LIMIT).returns<MessageRow[]>();
  check(error, "new messages");
  const now = new Date();
  return (data ?? []).map((row) => toMessageView(row, userId, now));
}

/**
 * The Chats tab badge for every page with the tab bar. Returns null on a read
 * error: a missing badge must never take the page down with it.
 */
export async function loadChatsBadge(supabase: SupabaseClient, userId: string): Promise<string | null> {
  const [chats, requests, added] = await Promise.all([
    supabase.rpc("chat_list"),
    supabase.from("message_requests").select("id", { count: "exact", head: true })
      .eq("to_user_id", userId).eq("status", "pending"),
    // Stops at 10: the badge shows "9+" anyway.
    supabase.rpc("added_me", { p_limit: 10 }),
  ]);
  const error = chats.error ?? requests.error ?? added.error;
  if (error) {
    console.error("chats badge failed", { code: error.code });
    return null;
  }
  return chatsBadge(
    ((chats.data ?? []) as ChatRow[]).map((row) => Number(row.unread)), requests.count ?? 0, (added.data ?? []).length,
  );
}

/** Reactions loaded per chat: plenty for 90 days of one conversation. */
const REACTION_LIMIT = 500;

export type ChatExtras = { reactions: Record<string, ReactionView[]>; seenAt: string | null };

/** Newest reactions in a chat, and when the other person last read it (migration 29). */
export async function loadChatExtras(supabase: SupabaseClient, userId: string, conversationId: string): Promise<ChatExtras> {
  const [reactions, seen] = await Promise.all([
    // SECURITY: reactions_read RLS returns nothing for non-members
    supabase.from("message_reactions").select("message_id, user_id, emoji")
      .eq("conversation_id", conversationId).order("created_at", { ascending: true }).limit(REACTION_LIMIT),
    supabase.rpc("chat_seen", { p_conversation: conversationId }),
  ]);
  check(reactions.error ?? seen.error, "chat extras");
  return {
    reactions: groupReactions((reactions.data ?? []) as ReactionRow[], userId),
    seenAt: typeof seen.data === "string" ? seen.data : null,
  };
}

/** Whether this user is in the chat. cm_read RLS only ever shows your own membership row. */
export async function isMember(supabase: SupabaseClient, userId: string, conversationId: string): Promise<boolean> {
  const { data, error } = await supabase.from("conversation_members").select("user_id")
    .eq("conversation_id", conversationId).eq("user_id", userId).maybeSingle();
  check(error, "membership");
  return Boolean(data);
}

/** Stamps the caller's last_read_at (migration 8 RPC; only ever their own membership). */
export async function markRead(supabase: SupabaseClient, conversationId: string): Promise<void> {
  const { error } = await supabase.rpc("mark_conversation_read", { p_conversation_id: conversationId });
  check(error, "mark read");
}
