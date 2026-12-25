import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Avatar } from "@/components/feed/PostCard";
import { ChatThread } from "@/components/messages/ChatThread";
import { SafetyMenu } from "@/components/safety/SafetyMenu";
import { requireActiveAccount } from "@/lib/auth/account";
import { chatBanner } from "@/lib/messages/input";
import { loadChatExtras, loadConversation, loadCooldown, markRead } from "@/lib/messages/load";
import { loadConnection } from "@/lib/people/load";
import { isUuid } from "@/lib/posts/input";
import { createUserClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Chat · SlydThru" };
export const dynamic = "force-dynamic";

/** §9 /chats/[id] — one conversation. */
export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireActiveAccount();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  // SECURITY: user client only — RLS returns nothing unless the viewer is a member (§6, migration 8)
  const supabase = await createUserClient();
  const [chat, cooldown, extras] = await Promise.all([
    loadConversation(supabase, user.id, id), loadCooldown(supabase, user.id), loadChatExtras(supabase, user.id, id),
  ]);
  if (!chat) notFound();
  await markRead(supabase, id);
  const { header, messages } = chat;
  // Friends chatting about nothing in particular get a lighter line (migration 21).
  const connection = header.otherId && !header.post ? await loadConnection(supabase, header.otherId) : null;
  const banner = chatBanner(Boolean(connection?.iAdded && connection.theyAdded), header.post !== null);
  const price = header.post?.priceGhs;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4">
      <header className="sticky top-0 z-10 space-y-2 border-b border-ink/10 bg-paper pb-3 pt-4">
        <div className="flex items-center gap-2">
          <Link href="/chats" aria-label="Back to chats" className="-ml-2 rounded-pill p-2 hover:bg-ink/[0.06]">
            <ArrowLeft aria-hidden strokeWidth={1.8} className="h-6 w-6" />
          </Link>
          {header.otherId ? (
            <Link href={`/profile/${header.otherId}`} aria-label={`View ${header.otherName}'s profile`}
              className="flex min-w-0 items-center gap-2 rounded-pill py-1 pr-3 hover:bg-ink/[0.06]">
              <Avatar name={header.otherName} src={header.otherAvatarUrl} />
              <span className="min-w-0">
                <h1 className="truncate font-medium leading-tight">{header.otherName}</h1>
                {header.otherUsername && <p className="truncate text-xs text-ink-soft">@{header.otherUsername}</p>}
              </span>
            </Link>
          ) : (
            <>
              <Avatar name={header.otherName} src={header.otherAvatarUrl} />
              <h1 className="truncate font-medium">{header.otherName}</h1>
            </>
          )}
          {header.otherId && (
            <span className="ml-auto">
              <SafetyMenu report={{ targetType: "user", targetId: header.otherId }}
                block={{ userId: header.otherId, name: header.otherName, after: "/chats" }} />
            </span>
          )}
        </div>
        {header.post && (
          <Link href={`/posts/${header.post.id}`}
            className="inline-flex max-w-full rounded-sm border border-accent/50 px-2 py-0.5 text-xs">
            <span className="truncate">About: {header.post.title}</span>
            {price != null && <span className="ml-1 shrink-0 font-mono">· GH₵ {price.toLocaleString()}</span>}
          </Link>
        )}
        {header.post && header.otherId && !header.post.board && (
          // §9: the buyer shows a QR at the handover; the seller scans it.
          <Link href={header.post.mine ? "/handover/scan" : `/handover/new?post=${header.post.id}`}
            className="ml-2 inline-flex rounded-pill border border-ink/20 px-2.5 py-0.5 text-xs">
            {header.post.mine ? "Scan code" : "Handover code"}
          </Link>
        )}
        <p className="text-xs text-ink-soft">{banner}</p>
      </header>
      <ChatThread conversationId={header.id} otherName={header.otherName} initial={messages} cooldown={cooldown}
        initialReactions={extras.reactions} initialSeenAt={extras.seenAt} />
    </div>
  );
}
