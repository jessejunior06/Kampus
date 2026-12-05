"use client";
import { useCallback, useRef, useState } from "react";
import type { PostCardData } from "@/components/feed/PostCard";
import { NETWORK_ERROR } from "@/lib/post-json";
import type { FeedMode } from "@/lib/feed/query";

export type FeedPageData = { cards: PostCardData[]; nextOffset: number | null };

async function fetchPage(mode: FeedMode, offset: number): Promise<FeedPageData> {
  const res = await fetch(`/api/feed?mode=${mode}&offset=${offset}`, { cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : NETWORK_ERROR);
  return data as FeedPageData;
}

/** Feed state: mode switch, infinite scroll and refresh. Stale responses are ignored. */
export function useFeed(initial: FeedPageData) {
  const [mode, setModeState] = useState<FeedMode>("fresh");
  const [cards, setCards] = useState(initial.cards);
  const [nextOffset, setNextOffset] = useState(initial.nextOffset);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);
  const lastAttempt = useRef<{ mode: FeedMode; offset: number }>({ mode: "fresh", offset: 0 });

  const load = useCallback(async (forMode: FeedMode, offset: number) => {
    const request = ++latest.current;
    lastAttempt.current = { mode: forMode, offset };
    setLoading(true);
    setError(null);
    try {
      const page = await fetchPage(forMode, offset);
      if (request !== latest.current) return;
      setCards((prev) => (offset === 0 ? page.cards : [...prev, ...page.cards]));
      setNextOffset(page.nextOffset);
    } catch (err) {
      if (request === latest.current) setError(err instanceof Error ? err.message : NETWORK_ERROR);
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, []);

  const setMode = useCallback((next: FeedMode) => {
    setModeState(next);
    setCards([]);
    setNextOffset(null);
    void load(next, 0);
  }, [load]);

  const loadMore = useCallback(() => {
    if (!loading && !error && nextOffset !== null) void load(mode, nextOffset);
  }, [loading, error, nextOffset, mode, load]);

  const retry = useCallback(() => void load(lastAttempt.current.mode, lastAttempt.current.offset), [load]);
  const refresh = useCallback(() => load(mode, 0), [load, mode]);

  return { mode, setMode, cards, hasMore: nextOffset !== null, loading, error, loadMore, retry, refresh };
}
