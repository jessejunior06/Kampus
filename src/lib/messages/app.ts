import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadConnection, loadAddedYouCount } from "@/lib/people/load";
import { chatBanner, chatsBadge } from "./input";
import { loadChatExtras, loadConversation, loadCooldown, loadInbox, markRead, type ChatExtras, type ChatHeader } from "./load";
import type { ChatView, MessageView, RequestView } from "./views";

// The mobile app's chat screens (docs/mobile-plan.md phase 3): the same pieces the
// website's /chats and /chats/[id] pages load, as JSON. Every loader takes the viewer's
// client, so RLS decides what they see (§6, migration 8).

export type InboxBundle = { requests: RequestView[]; chats: ChatView[]; addedYouCount: number; badge: string | null };

export async function loadInboxBundle(supabase: SupabaseClient, userId: string): Promise<InboxBundle> {
  const [{ requests, chats }, addedYouCount] = await Promise.all([loadInbox(supabase, userId), loadAddedYouCount(supabase)]);
  const badge = chatsBadge(chats.map((c) => (c.unread ? 1 : 0)), requests.length, addedYouCount);
  return { requests, chats, addedYouCount, badge };
}

export type ChatBundle = ChatExtras & {
  header: ChatHeader; messages: MessageView[]; cooldown: string | null; banner: string;
};

/** One chat as /chats/[id] shows it, marked read. Null when the viewer isn't a member. */
export async function loadChatBundle(supabase: SupabaseClient, userId: string, id: string): Promise<ChatBundle | null> {
  const [chat, cooldown, extras] = await Promise.all([
    loadConversation(supabase, userId, id), loadCooldown(supabase, userId), loadChatExtras(supabase, userId, id),
  ]);
  if (!chat) return null;
  await markRead(supabase, id);
  // Friends chatting about nothing in particular get a lighter line (migration 21).
  const connection = chat.header.otherId && !chat.header.post ? await loadConnection(supabase, chat.header.otherId) : null;
  const banner = chatBanner(Boolean(connection?.iAdded && connection.theyAdded), chat.header.post !== null);
  return { ...chat, ...extras, cooldown, banner };
}
