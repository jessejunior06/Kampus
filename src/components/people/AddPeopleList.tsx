"use client";
import { useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/feed/PostCard";
import { Button } from "@/components/ui/Button";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";
import type { ListPerson } from "@/lib/people/connection";

type Props = {
  title: string;
  /** "Add back" for people who added you, "Add" for suggestions. */
  actionLabel: "Add back" | "Add";
  people: ListPerson[];
  /** /style: no saving. */
  live?: boolean;
};
type Done = Record<string, { conversationId: string | null }>;

/** A list of people on Add friends, each with an add button (CLAUDE.md §5 Part 2). */
export function AddPeopleList({ title, actionLabel, people, live = true }: Props) {
  const [done, setDone] = useState<Done>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (people.length === 0) return null;
  const headingId = `list-${title.toLowerCase().replace(/\W+/g, "-")}`;

  async function add(id: string) {
    if (!live) {
      setDone({ ...done, [id]: { conversationId: null } });
      return;
    }
    setBusy(id);
    setError(null);
    try {
      const res = await postJson(`/api/people/${id}/add`, {}, "PUT");
      if (!res.ok) {
        setError(res.data.error ?? NETWORK_ERROR);
        return;
      }
      setDone({ ...done, [id]: { conversationId: res.data.conversationId ?? null } });
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby={headingId} className="space-y-2">
      <h2 id={headingId} className="text-[17px] font-semibold">{title}</h2>
      <ul className="divide-y divide-ink/10 rounded border border-ink/10">
        {people.map((p) => {
          const result = done[p.id];
          return (
            <li key={p.id} className="flex items-center gap-3 px-4 py-3">
              <Link href={`/profile/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={p.displayName} src={p.avatarUrl} />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{p.displayName}</span>
                  <span className="block truncate text-sm text-ink-soft">
                    {p.username ? `@${p.username}` : "No username yet"}
                    {p.detail && ` · ${p.detail}`}
                  </span>
                </span>
              </Link>
              {result ? (
                result.conversationId
                  ? <Link href={`/chats/${result.conversationId}`}
                      className="inline-flex h-8 shrink-0 items-center rounded-pill bg-ink px-3 text-sm font-medium text-paper hover:bg-ink/90">
                      Message
                    </Link>
                  : <span className="shrink-0 text-sm text-ink-soft">{actionLabel === "Add back" ? "Friends" : "Added"}</span>
              ) : (
                <Button size="sm" className="shrink-0" disabled={busy !== null} onClick={() => void add(p.id)}>
                  {busy === p.id ? "Adding" : actionLabel}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="text-sm text-ink">{error}</p>}
    </section>
  );
}
