import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiResult } from "./api";
import type { FeedPage, PostCard } from "./types";

type State = { key: string; cards: PostCard[]; next: number | null; loading: boolean; refreshing: boolean; error: string | null };
const start = (key: string): State => ({ key, cards: [], next: 0, loading: true, refreshing: false, error: null });

/**
 * Infinite scroll over a paged API (20 a page on Home, 24 on Explore). Reloads from the top
 * whenever `key` changes; answers for an older key are dropped, so a fast switch never mixes lists.
 */
export function usePages(key: string, load: (offset: number) => Promise<ApiResult<FeedPage>>) {
  const [stored, setState] = useState<State>(() => start(key));
  // A new key shows its loading state at once, before its first page arrives.
  const state = stored.key === key ? stored : start(key);
  const busy = useRef(false);
  const loader = useRef(load);
  useEffect(() => { loader.current = load; }, [load]);

  const fetchPage = useCallback(async (forKey: string, offset: number, append: boolean) => {
    busy.current = true;
    const res = await loader.current(offset);
    busy.current = false;
    setState((s) => {
      const base = s.key === forKey ? s : start(forKey);
      if (!res.ok) return { ...base, loading: false, refreshing: false, error: res.error };
      const fresh = append ? res.data.cards.filter((c) => !base.cards.some((o) => o.id === c.id)) : res.data.cards;
      return { key: forKey, cards: append ? [...base.cards, ...fresh] : fresh, next: res.data.nextOffset, loading: false, refreshing: false, error: null };
    });
  }, []);

  useEffect(() => { void fetchPage(key, 0, false); }, [key, fetchPage]);

  const refresh = useCallback(() => {
    setState((s) => (s.key === key ? { ...s, refreshing: true } : s));
    void fetchPage(key, 0, false);
  }, [key, fetchPage]);

  const more = useCallback(() => {
    if (busy.current || state.next === null || state.loading || state.error) return;
    void fetchPage(key, state.next, true);
  }, [key, fetchPage, state.next, state.loading, state.error]);

  return { ...state, refresh, more };
}
