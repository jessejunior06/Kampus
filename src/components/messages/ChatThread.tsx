"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { POLL_MS } from "@/lib/messages/input";
import type { MessageView } from "@/lib/messages/views";
import { ChatComposer } from "./ChatComposer";
import { MessageBubble } from "./MessageBubble";

type Props = { conversationId: string; otherName: string; initial: MessageView[]; cooldown: string | null };

/** Adds messages not already shown (the poll can return the newest one again), oldest first. */
function merge(current: MessageView[], incoming: MessageView[]): MessageView[] {
  const seen = new Set(current.map((m) => m.id));
  const fresh = incoming.filter((m) => !seen.has(m.id));
  return fresh.length ? [...current, ...fresh] : current;
}

/** §9 /chats/[id] message list + input. Checks for new messages every 5s and on return to the tab. */
export function ChatThread({ conversationId, otherName, initial, cooldown }: Props) {
  const [messages, setMessages] = useState(initial);
  const [replyTo, setReplyTo] = useState<MessageView | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const latest = useRef(initial.at(-1)?.createdAt ?? new Date(0).toISOString());

  useEffect(() => {
    latest.current = messages.at(-1)?.createdAt ?? latest.current;
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  const poll = useCallback(async () => {
    try {
      const res = await fetch(`/api/chats/${conversationId}/messages?after=${encodeURIComponent(latest.current)}`);
      if (!res.ok) return;
      const data: { messages?: MessageView[] } = await res.json();
      if (data.messages?.length) setMessages((prev) => merge(prev, data.messages ?? []));
    } catch {
      // Offline: the next tick tries again.
    }
  }, [conversationId]);

  useEffect(() => {
    const timer = setInterval(() => { if (document.visibilityState === "visible") void poll(); }, POLL_MS);
    const onVisible = () => { if (document.visibilityState === "visible") void poll(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [poll]);

  const onSent = useCallback((message: MessageView) => setMessages((prev) => merge(prev, [message])), []);
  const cancelReply = useCallback(() => setReplyTo(null), []);

  return (
    <div className="flex flex-1 flex-col">
      <ul className="flex-1 space-y-2 py-4">
        {messages.length === 0 && <li className="text-center text-sm text-ink-soft">No messages yet. Say hello.</li>}
        {messages.map((m) => <MessageBubble key={m.id} message={m} otherName={otherName} onReply={setReplyTo} />)}
      </ul>
      <div ref={bottom} />
      <ChatComposer conversationId={conversationId} otherName={otherName} cooldown={cooldown}
        replyTo={replyTo} onCancelReply={cancelReply} onSent={onSent} />
    </div>
  );
}
