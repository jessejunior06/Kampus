"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/feed/PostCard";
import { usePullToRefresh } from "@/components/feed/usePullToRefresh";
import { RequestCard } from "@/components/messages/RequestCard";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";
import type { ChatView, RequestView } from "@/lib/messages/views";

const SEGMENTS = ["Requests", "Chats"] as const;
type Segment = (typeof SEGMENTS)[number];

function ChatRow({ chat }: { chat: ChatView }) {
  return (
    <li>
      <Link href={`/chats/${chat.id}`} className="flex items-center gap-3 border-b border-ink/10 py-3">
        <Avatar name={chat.name} src={chat.avatarUrl} />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-2">
            <span className="truncate font-medium">{chat.name}</span>
            <span className="shrink-0 font-mono text-xs text-ink-soft">{chat.time}</span>
          </p>
          {chat.about && <p className="truncate text-xs text-ink-soft">About: {chat.about}</p>}
          <p className="truncate text-sm text-ink-soft">{chat.snippet}</p>
        </div>
        {chat.unread && (
          <span aria-label={`${chat.unread} unread`} className="flex h-5 min-w-5 items-center justify-center rounded-pill bg-accent px-1.5 font-mono text-[11px] text-paper">
            {chat.unread}
          </span>
        )}
      </Link>
    </li>
  );
}

/** §9 /chats: pending requests and conversations, pull to refresh. */
export function Inbox({ requests, chats }: { requests: RequestView[]; chats: ChatView[] }) {
  const router = useRouter();
  const [segment, setSegment] = useState<Segment>(requests.length > 0 ? "Requests" : "Chats");
  const [pending, setPending] = useState(requests);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { pull, refreshing } = usePullToRefresh(async () => router.refresh());

  async function answer(id: string, action: "accept" | "decline") {
    setBusyId(id);
    setError(null);
    try {
      const { ok, data } = await postJson(`/api/requests/${id}/${action}`, {});
      if (!ok) {
        setError(data.error ?? NETWORK_ERROR);
        return;
      }
      if (action === "accept" && data.conversationId) {
        router.push(`/chats/${data.conversationId}`);
        return;
      }
      setPending((prev) => prev.filter((r) => r.id !== id));
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4" style={{ transform: pull ? `translateY(${pull / 2}px)` : undefined }}>
      {refreshing && <p className="text-center text-sm text-ink-soft">Refreshing</p>}
      <SegmentedControl label="Inbox" options={SEGMENTS} value={segment} onChange={setSegment} />
      {error && <p role="alert" className="text-sm">{error}</p>}
      {segment === "Requests" ? (
        pending.length === 0 ? (
          <p className="text-ink-soft">No requests waiting. When a buyer messages you about a post, it shows up here.</p>
        ) : (
          <ul className="space-y-3">
            {pending.map((r) => (
              <li key={r.id}>
                <RequestCard request={r} busy={busyId === r.id}
                  onAccept={() => void answer(r.id, "accept")} onDecline={() => void answer(r.id, "decline")} />
              </li>
            ))}
          </ul>
        )
      ) : chats.length === 0 ? (
        <p className="text-ink-soft">No chats yet. Find something on the feed and message the seller.</p>
      ) : (
        <ul>{chats.map((c) => <ChatRow key={c.id} chat={c} />)}</ul>
      )}
    </div>
  );
}
