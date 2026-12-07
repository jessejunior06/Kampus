import type { RequestCardData } from "@/components/messages/RequestCard";
import { memberSince, messageTime, unreadLabel } from "./input";

const FALLBACK_NAME = "Kampus student";
const GONE_POST = "a post that's no longer up";

export type MessageRow = { id: string; body: string | null; sender_id: string; created_at: string };
export type MessageView = { id: string; body: string; mine: boolean; time: string; createdAt: string };

export function toMessageView(row: MessageRow, viewerId: string, now: Date): MessageView {
  return {
    id: row.id,
    body: row.body ?? "",
    mine: row.sender_id === viewerId,
    time: messageTime(row.created_at, now),
    createdAt: row.created_at,
  };
}

export type RequestRow = {
  id: string;
  context_label: string | null;
  from: { display_name: string; created_at: string; campus: { name: string } | null } | null;
  post: { title: string } | null;
};
export type RequestView = RequestCardData & { id: string };

export function toRequestView(row: RequestRow): RequestView {
  return {
    id: row.id,
    name: row.from?.display_name ?? FALLBACK_NAME,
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
  last_body: string | null;
  last_sender: string | null;
  unread: number;
};
export type ChatView = { id: string; name: string; about: string | null; snippet: string; time: string; unread: string | null };

export function toChatView(row: ChatRow, viewerId: string, now: Date): ChatView {
  const body = row.last_body ?? "";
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
