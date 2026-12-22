import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { POLL_MS } from "@/lib/messages/input";
import { TYPING_SEND_MS, type Reaction } from "@/lib/messages/reactions";
import { loadChat, pollChat, react, sendTyping, type Chat, type Message, type Reactions } from "./chats";

/** Adds new messages in time order, without repeats. */
function merge(prev: Message[], next: Message[]): Message[] {
  const seen = new Set(prev.map((m) => m.id));
  return [...prev, ...next.filter((m) => !seen.has(m.id))].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Your reaction on one message, changed at once; the next check brings back the saved state either way. */
function withMine(prev: Reactions, messageId: string, emoji: Reaction | null): Reactions {
  const others = (prev[messageId] ?? []).filter((r) => !r.mine);
  return { ...prev, [messageId]: emoji ? [...others, { emoji, mine: true }] : others };
}

/**
 * One chat, checked every 3 seconds while it's on screen and the app is open, as on the
 * website (§9, migration 29): new messages, reactions, "Seen" and "typing…".
 */
export function useChat(chatId: string) {
  const [chat, setChat] = useState<Chat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const latest = useRef(new Date(0).toISOString());
  const lastTypingSent = useRef(0);

  useEffect(() => {
    void loadChat(chatId).then((res) => {
      if (!res.ok) return setError(res.status === 404 ? "This chat isn't available." : res.error);
      latest.current = res.data.messages.at(-1)?.createdAt ?? latest.current;
      setChat(res.data);
    });
  }, [chatId]);

  const poll = useCallback(async () => {
    const res = await pollChat(chatId, latest.current);
    if (!res.ok) return; // Offline: the next tick tries again.
    const { messages, reactions, seenAt } = res.data;
    latest.current = messages.at(-1)?.createdAt ?? latest.current;
    setChat((c) => (c ? { ...c, messages: merge(c.messages, messages), reactions, seenAt } : c));
    setTyping(Boolean(res.data.typing));
  }, [chatId]);

  useFocusEffect(useCallback(() => {
    const timer = setInterval(() => { if (AppState.currentState === "active") void poll(); }, POLL_MS);
    const sub = AppState.addEventListener("change", (state) => { if (state === "active") void poll(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [poll]));

  const onSent = useCallback((message: Message) => {
    lastTypingSent.current = 0;
    latest.current = message.createdAt > latest.current ? message.createdAt : latest.current;
    setChat((c) => (c ? { ...c, messages: merge(c.messages, [message]) } : c));
  }, []);

  // At most one "typing" signal every 3 seconds; it fades on its own after 6.
  const onTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastTypingSent.current < TYPING_SEND_MS) return;
    lastTypingSent.current = now;
    void sendTyping(chatId);
  }, [chatId]);

  const onReact = useCallback(async (messageId: string, emoji: Reaction | null) => {
    setChat((c) => (c ? { ...c, reactions: withMine(c.reactions, messageId, emoji) } : c));
    await react(messageId, emoji);
    void poll();
  }, [poll]);

  return { chat, error, typing, onSent, onTyping, onReact };
}
