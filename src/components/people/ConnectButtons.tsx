"use client";
import { useState } from "react";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";
import {
  addLabel, connectionKind, connectionNote, removeQuestion, type Connection,
} from "@/lib/people/connection";

const LINK_CLASS = "inline-flex h-12 items-center justify-center rounded-pill px-6 text-base font-medium";

type Props = {
  person: { id: string; name: string };
  initial: Connection;
  /** A message request about their newest post, for people who aren't friends yet. */
  requestHref: string | null;
  /** /style: no saving. */
  live?: boolean;
};

/** Add / Add back / Added / Friends, and Message, on someone's profile (CLAUDE.md §5 Part 2). */
export function ConnectButtons({ person, initial, requestHref, live = true }: Props) {
  const [conn, setConn] = useState(initial);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const kind = connectionKind(conn);
  const isAdded = kind === "added" || kind === "friends";

  async function send(method: "PUT" | "DELETE") {
    if (!live) {
      setConn(method === "PUT" ? { ...conn, iAdded: true } : { ...conn, iAdded: false });
      setConfirming(false);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await postJson(`/api/people/${person.id}/add`, {}, method);
      if (!res.ok) {
        setError(res.data.error ?? NETWORK_ERROR);
        return;
      }
      setConn(method === "PUT"
        ? { iAdded: true, theyAdded: res.data.status === "friends", conversationId: res.data.conversationId ?? null }
        : { ...conn, iAdded: false, conversationId: null });
      setConfirming(false);
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  const chatHref = kind === "friends" && conn.conversationId ? `/chats/${conn.conversationId}` : null;
  const messageHref = chatHref ?? requestHref;
  const note = connectionNote(kind, person.name);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {isAdded ? (
          <Button size="lg" variant="outline" disabled={busy} onClick={() => setConfirming(true)} aria-expanded={confirming}>
            {addLabel(kind)}
          </Button>
        ) : (
          <Button size="lg" disabled={busy} onClick={() => void send("PUT")}>
            <UserPlus aria-hidden strokeWidth={2.4} className="h-5 w-5" />
            {busy ? "Adding" : addLabel(kind)}
          </Button>
        )}
        {messageHref && (
          <Link href={messageHref}
            className={`${LINK_CLASS} ${chatHref ? "bg-ink text-paper hover:bg-ink/90" : "border border-ink/20 hover:bg-ink/[0.04]"}`}>
            Message
          </Link>
        )}
      </div>
      {confirming && (
        <div className="space-y-2 rounded border border-ink/10 p-3">
          <p className="text-sm">{removeQuestion(kind, person.name)}</p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => void send("DELETE")}>
              {busy ? "Removing" : "Remove"}
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>Keep</Button>
          </div>
        </div>
      )}
      {note && !confirming && <p className="text-sm text-ink-soft">{note}</p>}
      {error && <p role="alert" className="text-sm text-ink">{error}</p>}
    </div>
  );
}
