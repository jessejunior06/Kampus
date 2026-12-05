"use client";
import { useRef, useState } from "react";
import { Bookmark, Heart } from "lucide-react";
import { cn } from "@/lib/cn";
import { toggleLike, type LikeState } from "@/lib/posts/engagement";

const SAVE_ERROR = "Couldn't save that. Check your connection and try again.";

type Common = {
  postId: string;
  /** False on /style: toggles locally, never calls the API. */
  live?: boolean;
  onError?: (message: string | null) => void;
};

/**
 * Optimistic toggle: the UI flips at once, the request follows, and a failure
 * flips it back. Taps while a request is in flight are ignored.
 */
function useOptimistic<T>(initial: T, { live = true, onError }: Omit<Common, "postId">) {
  const [state, setState] = useState(initial);
  const busy = useRef(false);

  async function apply(next: T, url: string, on: boolean) {
    if (busy.current) return;
    const previous = state;
    setState(next);
    onError?.(null);
    if (!live) return;
    busy.current = true;
    try {
      const res = await fetch(url, { method: on ? "PUT" : "DELETE" });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? SAVE_ERROR);
    } catch (err) {
      setState(previous);
      onError?.(err instanceof Error ? err.message : SAVE_ERROR);
    } finally {
      busy.current = false;
    }
  }

  return { state, apply };
}

export function LikeButton({ postId, liked, likes, ...opts }: Common & LikeState) {
  const { state, apply } = useOptimistic<LikeState>({ liked, likes }, opts);
  const toggle = () => {
    const next = toggleLike(state);
    void apply(next, `/api/posts/${postId}/like`, next.liked);
  };
  return (
    <button type="button" onClick={toggle} aria-label={state.liked ? "Unlike" : "Like"} aria-pressed={state.liked}
      className="flex items-center gap-1 text-sm">
      <Heart aria-hidden strokeWidth={state.liked ? 2.4 : 1.8} className={cn("h-5 w-5", state.liked && "fill-accent text-accent")} />
      <span className="font-mono">{state.likes}</span>
    </button>
  );
}

export function SaveButton({ postId, saved, ...opts }: Common & { saved: boolean }) {
  const { state, apply } = useOptimistic(saved, opts);
  return (
    <button type="button" onClick={() => void apply(!state, `/api/posts/${postId}/save`, !state)}
      aria-label={state ? "Unsave" : "Save"} aria-pressed={state}>
      <Bookmark aria-hidden strokeWidth={state ? 2.4 : 1.8} className={cn("h-5 w-5", state && "fill-ink")} />
    </button>
  );
}
