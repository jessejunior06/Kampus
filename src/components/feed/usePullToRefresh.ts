"use client";
import { useEffect, useRef, useState } from "react";

/** How far (px) a pull must travel before letting go refreshes. */
export const PULL_THRESHOLD = 70;
const MAX_PULL = 110;

/** Touch pull-down at the top of the page. `pull` is the current distance in px. */
export function usePullToRefresh(onRefresh: () => Promise<void>) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const start = useRef<number | null>(null);
  const distance = useRef(0);
  const callback = useRef(onRefresh);

  useEffect(() => {
    callback.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    const onStart = (e: TouchEvent) => {
      start.current = window.scrollY <= 0 && !refreshing ? e.touches[0].clientY : null;
    };
    const onMove = (e: TouchEvent) => {
      if (start.current === null) return;
      distance.current = Math.min(MAX_PULL, Math.max(0, e.touches[0].clientY - start.current));
      setPull(distance.current);
    };
    const onEnd = async () => {
      const pulled = distance.current;
      start.current = null;
      distance.current = 0;
      setPull(0);
      if (pulled < PULL_THRESHOLD) return;
      setRefreshing(true);
      try {
        await callback.current();
      } finally {
        setRefreshing(false);
      }
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
    };
  }, [refreshing]);

  return { pull, refreshing };
}
