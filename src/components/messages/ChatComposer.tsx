"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ImagePlus, SendHorizontal, X } from "lucide-react";
import { TEXTAREA_CLASS } from "@/components/ui/Field";
import { toJpeg } from "@/lib/media/to-jpeg";
import { MESSAGE_GENERIC_ERROR, MESSAGE_MAX } from "@/lib/messages/input";
import type { MessageView } from "@/lib/messages/views";
import { quoteAuthor } from "./MessageBubble";

type Props = {
  conversationId: string;
  otherName: string;
  cooldown: string | null;
  replyTo: MessageView | null;
  onCancelReply: () => void;
  onSent: (message: MessageView) => void;
  /** Called on each keystroke; the thread throttles what it sends (migration 29). */
  onTyping?: () => void;
};

type Photo = { blob: Blob; url: string };

const ICON_BUTTON = "flex h-11 w-11 shrink-0 items-center justify-center rounded-pill";

function replyText(message: MessageView): string {
  return message.body || (message.photo ? "Photo" : "");
}

/** Sends text as JSON, or a photo (with optional caption) as a form. Either can be a reply. */
async function send(conversationId: string, body: string, photo: Photo | null, replyTo: string | null) {
  if (photo) {
    const form = new FormData();
    form.append("photo", photo.blob, "photo.jpg");
    form.append("body", body);
    if (replyTo) form.append("replyTo", replyTo);
    return fetch(`/api/chats/${conversationId}/photos`, { method: "POST", body: form });
  }
  return fetch(`/api/chats/${conversationId}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ body, replyTo }),
  });
}

/** §9 message input: text, image attach (24h auto-delete), send. Plus the reply bar. */
export function ChatComposer({ conversationId, otherName, cooldown, replyTo, onCancelReply, onSent, onTyping }: Props) {
  const [body, setBody] = useState("");
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const textArea = useRef<HTMLTextAreaElement>(null);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);
  useEffect(() => { if (replyTo) textArea.current?.focus(); }, [replyTo]);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const blob = await toJpeg(file);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setError("Couldn't read that photo. Try a different one.");
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await send(conversationId, body, photo, replyTo?.id ?? null);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : MESSAGE_GENERIC_ERROR);
        return;
      }
      onSent(data.message as MessageView);
      setBody("");
      setPhoto(null);
      onCancelReply();
    } catch {
      setError(MESSAGE_GENERIC_ERROR);
    } finally {
      setBusy(false);
    }
  }

  const locked = cooldown !== null;
  const canSend = !locked && !busy && (photo !== null || body.trim().length > 0);
  return (
    <form onSubmit={submit} className="sticky bottom-0 space-y-2 border-t border-ink/10 bg-paper py-3">
      {locked && <p className="text-sm text-ink-soft">{cooldown}</p>}
      {error && <p role="alert" className="text-sm">{error}</p>}
      {replyTo && (
        <div className="flex items-start gap-2 rounded-sm border-l-2 border-accent/60 bg-ink/[0.04] px-3 py-2 text-sm">
          <div className="min-w-0 flex-1">
            <p className="font-medium">Replying to {quoteAuthor(replyTo.mine, otherName)}</p>
            <p className="truncate text-ink-soft">{replyText(replyTo)}</p>
          </div>
          <button type="button" onClick={onCancelReply} aria-label="Cancel reply" className="text-ink-soft hover:text-ink">
            <X aria-hidden strokeWidth={1.8} className="h-4 w-4" />
          </button>
        </div>
      )}
      {photo && (
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- blob: preview of the photo about to be sent */}
          <img src={photo.url} alt="Photo to send" className="h-16 w-16 rounded-sm border border-ink/10 object-cover" />
          <p className="flex-1 text-sm text-ink-soft">
            {busy ? "Checking and sending your photo" : "Deleted from the chat after 24 hours."}
          </p>
          <button type="button" onClick={() => setPhoto(null)} disabled={busy} aria-label="Remove photo"
            className="text-ink-soft hover:text-ink">
            <X aria-hidden strokeWidth={1.8} className="h-4 w-4" />
          </button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        <button type="button" onClick={() => fileInput.current?.click()} disabled={locked || busy} aria-label="Attach a photo"
          className={`${ICON_BUTTON} border border-ink/20 text-ink hover:bg-ink/[0.04] disabled:text-ink/30`}>
          <ImagePlus aria-hidden strokeWidth={1.8} className="h-5 w-5" />
        </button>
        <label className="flex-1">
          <span className="sr-only">Message</span>
          <textarea ref={textArea} value={body} onChange={(e) => { setBody(e.target.value); if (e.target.value) onTyping?.(); }} maxLength={MESSAGE_MAX} rows={1}
            disabled={locked} placeholder={locked ? "" : photo ? "Add a caption" : "Write a message"}
            className={`${TEXTAREA_CLASS} max-h-32 min-h-11`} />
        </label>
        <button type="submit" aria-label="Send" disabled={!canSend}
          className={`${ICON_BUTTON} bg-ink text-paper hover:bg-ink/90 disabled:bg-ink/20`}>
          <SendHorizontal aria-hidden strokeWidth={2.4} className="h-5 w-5" />
        </button>
      </div>
    </form>
  );
}
