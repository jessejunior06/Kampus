"use client";
import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { PostCard } from "@/components/feed/PostCard";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { FEED_MODES, MODE_LABELS, type FeedMode } from "@/lib/feed/query";
import { useFeed, type FeedPageData } from "./useFeed";
import { PULL_THRESHOLD, usePullToRefresh } from "./usePullToRefresh";

const LABELS = FEED_MODES.map((m) => MODE_LABELS[m]);
const modeFromLabel = (label: string): FeedMode => FEED_MODES.find((m) => MODE_LABELS[m] === label) ?? "fresh";

function PullHint({ pull, refreshing }: { pull: number; refreshing: boolean }) {
  if (!refreshing && pull === 0) return null;
  const text = refreshing ? "Refreshing" : pull >= PULL_THRESHOLD ? "Let go to refresh" : "Pull to refresh";
  return (
    <p aria-live="polite" style={{ height: refreshing ? 32 : pull / 2 }} className="flex items-end justify-center overflow-hidden text-xs text-ink-soft">
      {text}
    </p>
  );
}

function EmptyState({ mode }: { mode: FeedMode }) {
  if (mode === "friends") {
    return (
      <p className="py-10 text-center text-ink-soft">
        No posts from people you&apos;ve added yet.{" "}
        <Link href="/add" className="text-indigo underline">Find people to add →</Link>
      </p>
    );
  }
  return (
    <p className="py-10 text-center text-ink-soft">
      No posts yet.{" "}
      <Link href="/create" className="text-indigo underline">Be the first to post. →</Link>
    </p>
  );
}

/** Infinite scroll trigger: calls `onVisible` when it nears the viewport. */
function Sentinel({ onVisible }: { onVisible: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver((entries) => entries[0]?.isIntersecting && onVisible(), { rootMargin: "400px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [onVisible]);
  return <div ref={ref} aria-hidden className="h-px" />;
}

/** §9 home feed list: mode switch, 20 per page, infinite scroll, pull-to-refresh. */
export function HomeFeed({ initial, children }: { initial: FeedPageData; children: ReactNode }) {
  const feed = useFeed(initial);
  const { pull, refreshing } = usePullToRefresh(feed.refresh);
  const showEmpty = !feed.loading && !feed.error && feed.cards.length === 0;

  return (
    <div className="space-y-5">
      <PullHint pull={pull} refreshing={refreshing} />
      <SegmentedControl label="Feed" options={LABELS} value={MODE_LABELS[feed.mode]} onChange={(l) => feed.setMode(modeFromLabel(l))} />
      {children}
      <div className="space-y-4">
        {feed.cards.map((post) => <PostCard key={post.id} post={post} />)}
      </div>
      {showEmpty && <EmptyState mode={feed.mode} />}
      {feed.loading && !refreshing && <p className="py-4 text-center text-sm text-ink-soft">Loading</p>}
      {feed.error && (
        <div role="alert" className="space-y-2 py-4 text-center text-sm">
          <p>{feed.error}</p>
          <button type="button" onClick={feed.retry} className="text-indigo underline">Try again</button>
        </div>
      )}
      {feed.hasMore && <Sentinel onVisible={feed.loadMore} />}
    </div>
  );
}
