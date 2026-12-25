import type { RequestCardData } from "@/components/messages/RequestCard";
import { memberSince, messageTime, unreadLabel } from "./input";

const FALLBACK_NAME = "SlydThru student";
const GONE_POST = "a post that's no longer up";

/** Columns every message read selects. reply_to_id embeds the quoted message (migration 19). */
export const MESSAGE_COLUMNS =
  "id, body, sender_id, created_at, media_path, media_expires_at, reply:reply_to_id(id, body, sender_id, media_path, media_expires_at)";

type MediaFields = { media_path: string | null; media_expires_at: string | null };
type QuotedRow = MediaFields & { id: string; body: string | null; sender_id: string };
export type MessageRow = MediaFields & {
  id: string; body: string | null; sender_id: string; created_at: string; reply: QuotedRow | null;
};

/** "live": shown through /api/messages/[id]/photo. "expired": deleted after 24h. */
export type PhotoState = "live" | "expired" | null;
export type ReplyPreview = { id: string; mine: boolean; text: string };
export type MessageView = {
  id: string; body: string; mine: boolean; time: string; createdAt: string;
  photo: PhotoState; replyTo: ReplyPreview | null;
};

const QUOTE_MAX = 80;

// SECURITY: storage paths stay on the server; the browser gets a state only.
const photoState = (row: MediaFields): PhotoState =>
  row.media_path ? "live" : row.media_expires_at ? "expired" : null;

function quote(row: QuotedRow, viewerId: string): ReplyPreview {
  const body = row.body?.trim();
  const text = body ? (body.length <= QUOTE_MAX ? body : `${body.slice(0, QUOTE_MAX - 1)}…`) : "Photo";
  return { id: row.id, mine: row.sender_id === viewerId, text };
}

export function toMessageView(row: MessageRow, viewerId: string, now: Date): MessageView {
  return {
    id: row.id,
    body: row.body ?? "",
    mine: row.sender_id === viewerId,
    time: messageTime(row.created_at, now),
    createdAt: row.created_at,
    photo: photoState(row),
    replyTo: row.reply ? quote(row.reply, viewerId) : null,
  };
}

export type RequestRow = {
  id: string;
  context_label: string | null;
  from: { display_name: string; username: string | null; avatar_path?: string | null; created_at: string; campus: { name: string } | null } | null;
  post: { title: string } | null;
};
export type RequestView = RequestCardData & { id: string };

export function toRequestView(row: RequestRow): RequestView {
  return {
    id: row.id,
    name: row.from?.display_name ?? FALLBACK_NAME,
    username: row.from?.username ?? null,
    campus: row.from?.campus?.name ?? "Any campus",
    memberSince: row.from ? memberSince(row.from.created_at) : "",
    about: row.post?.title ?? GONE_POST,
    preview: row.context_label ?? undefined,
  };
}

/** A chat_list() row (migration 8). */
export type ChatRow = {
  conversation_id: string;
  last_message_at: string;
  other_id: string | null;
  other_name: string | null;
  post_title: string | null;
  /** Migration 23. */
  other_avatar?: string | null;
  last_body: string | null;
  last_sender: string | null;
  unread: number;
};
export type ChatView = {
  id: string; name: string; about: string | null; snippet: string; time: string; unread: string | null;
  /** Set by the loader, which knows the storage URL. */ avatarUrl?: string;
};

export function toChatView(row: ChatRow, viewerId: string, now: Date): ChatView {
  // A message with no text is a photo (migration 19).
  const body = row.last_body ?? "Photo";
  const snippet = !row.last_sender ? "Say hello." : row.last_sender === viewerId ? `You: ${body}` : body;
  return {
    id: row.conversation_id,
    name: row.other_name ?? FALLBACK_NAME,
    about: row.post_title,
    snippet,
    time: messageTime(row.last_message_at, now),
    unread: unreadLabel(Number(row.unread)),
  };
}
