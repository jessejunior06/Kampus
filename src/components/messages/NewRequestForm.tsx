"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { INPUT_CLASS } from "@/components/ui/Field";
import { NOTE_MAX } from "@/lib/messages/input";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";

export const SENT_COPY = "Request sent. They'll see it in their Requests.";

/** §9 /chats/new: optional note (200 characters) + Send request. */
export function NewRequestForm({ postId, disabled }: { postId: string; disabled: boolean }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { ok, data } = await postJson("/api/requests", { postId, note });
      if (ok) setSent(true);
      else setError(data.error ?? NETWORK_ERROR);
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  if (sent) return <p role="status" className="font-medium">{SENT_COPY}</p>;
  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block space-y-1.5">
        <span className="flex justify-between text-sm font-medium">
          Why are you reaching out?
          <span className="font-mono text-xs font-normal text-ink-soft">{note.length}/{NOTE_MAX}</span>
        </span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={NOTE_MAX} rows={3}
          disabled={disabled} placeholder="Optional" className={`${INPUT_CLASS} h-auto py-2`} />
      </label>
      {error && <p role="alert" className="text-sm">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={disabled || busy}>
        {busy ? "Sending" : "Send request"}
      </Button>
    </form>
  );
}
