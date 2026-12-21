"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { POLL_MS } from "@/lib/messages/input";
import {
  TYPING_SEND_MS, seenLabel, typingLabel, type Reaction, type ReactionView,
} from "@/lib/messages/reactions";
import type { MessageView } from "@/lib/messages/views";
import { ChatComposer } from "./ChatComposer";
import { MessageBubble } from "./MessageBubble";

type Reactions = Record<string, ReactionView[]>;
type Props = {
  conversationId: string; otherName: string; initial: MessageView[]; cooldown: string | null;
  /** Migration 29. */
  initialReactions?: Reactions;
  initialSeenAt?: string | null;
};
type Poll = { messages?: MessageView[]; reactions?: Reactions; seenAt?: string | null; typing?: boolean };

/** Adds messages not already shown (the poll can return the newest one again), oldest first. */
function merge(current: MessageView[], incoming: MessageView[]): MessageView[] {
  const seen = new Set(current.map((m) => m.id));
  const fresh = incoming.filter((m) => !seen.has(m.id));
  return fresh.length ? [...current, ...fresh] : current;
}

/** Your reaction on one message replaced (or removed), others' left as they are. */
function withMine(all: Reactions, messageId: string, emoji: Reaction | null): Reactions {
  const others = (all[messageId] ?? []).filter((r) => !r.mine);
  return { ...all, [messageId]: emoji ? [...others, { emoji, mine: true }] : others };
}

/**
 * §9 /chats/[id] message list + input. Every 3s (and on return to the tab) it picks up new
 * messages, reactions, "Seen" and "typing…" (migration 29).
 */
export function ChatThread({ conversationId, otherName, initial, cooldown, initialReactions = {}, initialSeenAt = null }: Props) {
  const [messages, setMessages] = useState(initial);
  const [reactions, setReactions] = useState<Reactions>(initialReactions);
  const [seenAt, setSeenAt] = useState<string | null>(initialSeenAt);
  const [typing, setTyping] = useState(false);
  const [replyTo, setReplyTo] = useState<MessageView | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const latest = useRef(initial.at(-1)?.createdAt ?? new Date(0).toISOString());
  const lastTypingSent = useRef(0);

  useEffect(() => {
    latest.current = messages.at(-1)?.createdAt ?? latest.current;
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  const poll = useCallback(async () => {
    try {
      const res = await fetch(`/api/chats/${conversationId}/messages?after=${encodeURIComponent(latest.current)}`);
      if (!res.ok) return;
      const data: Poll = await res.json();
      if (data.messages?.length) setMessages((prev) => merge(prev, data.messages ?? []));
      if (data.reactions) setReactions(data.reactions);
      if (data.seenAt !== undefined) setSeenAt(data.seenAt);
      setTyping(Boolean(data.typing));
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

  const onSent = useCallback((message: MessageView) => {
    lastTypingSent.current = 0;
    setMessages((prev) => merge(prev, [message]));
  }, []);
  const cancelReply = useCallback(() => setReplyTo(null), []);

  // At most one "typing" signal every 3 seconds; it fades on its own after 6.
  const onTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastTypingSent.current < TYPING_SEND_MS) return;
    lastTypingSent.current = now;
    void fetch(`/api/chats/${conversationId}/typing`, { method: "POST" }).catch(() => undefined);
  }, [conversationId]);

  // Shown at once; the next poll brings back the saved state either way.
  const onReact = useCallback(async (messageId: string, emoji: Reaction | null) => {
    setReactions((prev) => withMine(prev, messageId, emoji));
    await fetch(`/api/messages/${messageId}/reaction`, {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ emoji }),
    }).catch(() => undefined);
    void poll();
  }, [poll]);

  const lastMine = [...messages].reverse().find((m) => m.mine);
  const seen = seenLabel(seenAt, lastMine?.createdAt ?? null, new Date());

  return (
    <div className="flex flex-1 flex-col">
      <ul className="flex-1 space-y-2 py-4">
        {messages.length === 0 && <li className="text-center text-sm text-ink-soft">No messages yet. Say hello.</li>}
        {messages.map((m) => (
          <MessageBubble key={m.id} message={m} otherName={otherName} onReply={setReplyTo}
            reactions={reactions[m.id]} onReact={onReact} seen={m.id === lastMine?.id ? seen : null} />
        ))}
      </ul>
      <p aria-live="polite" className="min-h-5 text-sm text-ink-soft">{typing ? typingLabel(otherName) : ""}</p>
      <div ref={bottom} />
      <ChatComposer conversationId={conversationId} otherName={otherName} cooldown={cooldown}
        replyTo={replyTo} onCancelReply={cancelReply} onSent={onSent} onTyping={onTyping} />
    </div>
  );
}
