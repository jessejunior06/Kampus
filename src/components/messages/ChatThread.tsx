"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { SendHorizontal } from "lucide-react";
import { TEXTAREA_CLASS } from "@/components/ui/Field";
import { cn } from "@/lib/cn";
import { MESSAGE_GENERIC_ERROR, MESSAGE_MAX, POLL_MS } from "@/lib/messages/input";
import type { MessageView } from "@/lib/messages/views";

type Props = { conversationId: string; initial: MessageView[]; cooldown: string | null };

/** Adds messages not already shown (the poll can return the newest one again), oldest first. */
function merge(current: MessageView[], incoming: MessageView[]): MessageView[] {
  const seen = new Set(current.map((m) => m.id));
  const fresh = incoming.filter((m) => !seen.has(m.id));
  return fresh.length ? [...current, ...fresh] : current;
}

function Bubble({ message }: { message: MessageView }) {
  return (
    <li className={cn("flex", message.mine ? "justify-end" : "justify-start")}>
      <div className={cn("max-w-[80%] space-y-0.5 rounded px-3 py-2",
        message.mine ? "bg-ink text-paper" : "border border-ink/10")}>
        <p className="whitespace-pre-line break-words">{message.body}</p>
        <p className={cn("text-right font-mono text-[11px]", message.mine ? "text-paper/70" : "text-ink-soft")}>{message.time}</p>
      </div>
    </li>
  );
}

/** §9 /chats/[id] message list + input. Checks for new messages every 5s and on return to the tab. */
export function ChatThread({ conversationId, initial, cooldown }: Props) {
  const [messages, setMessages] = useState(initial);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/chats/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : MESSAGE_GENERIC_ERROR);
        return;
      }
      setMessages((prev) => merge(prev, [data.message as MessageView]));
      setBody("");
    } catch {
      setError(MESSAGE_GENERIC_ERROR);
    } finally {
      setBusy(false);
    }
  }

  const locked = cooldown !== null;
  return (
    <div className="flex flex-1 flex-col">
      <ul className="flex-1 space-y-2 py-4">
        {messages.length === 0 && <li className="text-center text-sm text-ink-soft">No messages yet. Say hello.</li>}
        {messages.map((m) => <Bubble key={m.id} message={m} />)}
      </ul>
      <div ref={bottom} />
      <form onSubmit={submit} className="sticky bottom-0 space-y-2 border-t border-ink/10 bg-paper py-3">
        {locked && <p className="text-sm text-ink-soft">{cooldown}</p>}
        {error && <p role="alert" className="text-sm">{error}</p>}
        <div className="flex items-end gap-2">
          <label className="flex-1">
            <span className="sr-only">Message</span>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={MESSAGE_MAX} rows={1}
              disabled={locked} placeholder={locked ? "" : "Write a message"}
              className={`${TEXTAREA_CLASS} max-h-32 min-h-11`} />
          </label>
          <button type="submit" aria-label="Send" disabled={locked || busy || !body.trim()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-pill bg-ink text-paper hover:bg-ink/90 disabled:bg-ink/20">
            <SendHorizontal aria-hidden strokeWidth={2.4} className="h-5 w-5" />
          </button>
        </div>
      </form>
    </div>
  );
}
