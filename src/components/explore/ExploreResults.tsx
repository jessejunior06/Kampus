"use client";
import { useState } from "react";
import Link from "next/link";
import { ExploreCard } from "@/components/explore/ExploreCard";
import type { PostCardData } from "@/components/feed/PostCard";
import { Button } from "@/components/ui/Button";
import { emptyMessage, exploreApiUrl, type ExploreQuery } from "@/lib/explore/query";
import { NETWORK_ERROR } from "@/lib/post-json";

type Page = { cards: PostCardData[]; nextOffset: number | null };
type Props = { initial: Page; query: ExploreQuery };

/** Results grid: 2 columns on phones, 3 on wider screens, "Show more" for the next 24. */
export function ExploreResults({ initial, query }: Props) {
  const [cards, setCards] = useState(initial.cards);
  const [nextOffset, setNextOffset] = useState(initial.nextOffset);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function more() {
    if (nextOffset === null) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(exploreApiUrl(query, nextOffset), { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(typeof data.error === "string" ? data.error : NETWORK_ERROR);
      const page = data as Page;
      setCards((prev) => {
        const seen = new Set(prev.map((c) => c.id));
        return [...prev, ...page.cards.filter((c) => !seen.has(c.id))];
      });
      setNextOffset(page.nextOffset);
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  if (cards.length === 0) {
    const nothingAtAll = !query.q && !query.category && !query.campus;
    return (
      <p className="py-8 text-ink-soft">
        {emptyMessage(query)}{" "}
        {nothingAtAll
          ? <Link href="/create" className="text-indigo underline">Post something →</Link>
          : <Link href="/explore" className="text-indigo underline">Clear filters</Link>}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {cards.map((post) => <li key={post.id}><ExploreCard post={post} /></li>)}
      </ul>
      {error && <p role="alert" className="text-sm">{error}</p>}
      {nextOffset !== null && (
        <Button variant="outline" className="w-full" disabled={busy} onClick={() => void more()}>
          {busy ? "Loading" : "Show more"}
        </Button>
      )}
    </div>
  );
}
