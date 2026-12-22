import type { PostKind } from "@/lib/posts/input";
import type { Reaction, ReactionView } from "@/lib/messages/reactions";
import { api, postJson } from "./api";

// The JSON the website's chat routes return (src/lib/messages/views.ts, load.ts, app.ts).
// Those files import web-only types, so the app mirrors the shapes here.

export type RequestItem = {
  id: string; name: string; avatarUrl?: string; username?: string | null;
  campus: string; memberSince: string; about: string; preview?: string;
};
export type ChatItem = { id: string; name: string; about: string | null; snippet: string; time: string; unread: string | null; avatarUrl?: string };
export type Inbox = { requests: RequestItem[]; chats: ChatItem[]; addedYouCount: number; badge: string | null };

export type ReplyPreview = { id: string; mine: boolean; text: string };
export type Message = {
  id: string; body: string; mine: boolean; time: string; createdAt: string;
  photo: "live" | "expired" | null; replyTo: ReplyPreview | null;
};
export type Reactions = Record<string, ReactionView[]>;
export type ChatHeader = {
  id: string; otherId: string | null; otherName: string; otherUsername: string | null; otherAvatarUrl?: string;
  post: { id: string; title: string; priceGhs: number | null; mine: boolean; board: boolean } | null;
};
export type Chat = { header: ChatHeader; messages: Message[]; reactions: Reactions; seenAt: string | null; cooldown: string | null; banner: string };
export type Poll = { messages: Message[]; reactions: Reactions; seenAt: string | null; typing: boolean };

export type RequestTarget = {
  post: { id: string; title: string; priceGhs: number | null; imageUrl?: string };
  seller: { name: string; avatarUrl?: string; campus: string; memberSince: string };
  mine: boolean; sold: boolean; wanted: boolean; kind: PostKind;
  existing: { status: string; conversationId: string | null } | null;
};

const id = (value: string) => encodeURIComponent(value);

export const loadInbox = () => api<Inbox>("/api/chats");
export const loadChat = (chatId: string) => api<Chat>(`/api/chats/${id(chatId)}`);
export const pollChat = (chatId: string, after: string) =>
  api<Poll>(`/api/chats/${id(chatId)}/messages?after=${encodeURIComponent(after)}`);

export const sendMessage = (chatId: string, body: string, replyTo: string | null) =>
  postJson<{ message: Message }>(`/api/chats/${id(chatId)}/messages`, { body, replyTo });

/** A photo, already resized to JPEG on the phone. The server scans it and strips its details (§10). */
export function sendPhoto(chatId: string, uri: string, caption: string, replyTo: string | null) {
  const form = new FormData();
  // React Native's FormData takes a file as { uri, name, type }.
  form.append("photo", { uri, name: "photo.jpg", type: "image/jpeg" } as unknown as Blob);
  if (caption) form.append("body", caption);
  if (replyTo) form.append("replyTo", replyTo);
  return api<{ message: Message }>(`/api/chats/${id(chatId)}/photos`, { method: "POST", body: form });
}

export const sendTyping = (chatId: string) => api(`/api/chats/${id(chatId)}/typing`, { method: "POST" });
export const react = (messageId: string, emoji: Reaction | null) =>
  postJson(`/api/messages/${id(messageId)}/reaction`, { emoji }, "PUT");

export const acceptRequest = (requestId: string) =>
  api<{ conversationId: string }>(`/api/requests/${id(requestId)}/accept`, { method: "POST" });
export const declineRequest = (requestId: string) => api(`/api/requests/${id(requestId)}/decline`, { method: "POST" });

export const loadRequestTarget = (postId: string) =>
  api<{ target: RequestTarget; cooldown: string | null }>(`/api/requests?post=${encodeURIComponent(postId)}`);
export const sendRequest = (postId: string, note: string) => postJson("/api/requests", { postId, note: note || null });

/** Where a chat's photo is served from: the server checks membership, then hands over a 5-minute link. */
export const photoUrl = (base: string, messageId: string) => `${base}/api/messages/${id(messageId)}/photo`;
