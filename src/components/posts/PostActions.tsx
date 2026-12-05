"use client";
import { useState } from "react";
import { LikeButton, SaveButton } from "@/components/feed/EngageButtons";

type Props = { postId: string; liked: boolean; likes: number; saved: boolean; mine: boolean };

/** Like, Message seller and Save for the post page. */
export function PostActions({ postId, liked, likes, saved, mine }: Props) {
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3 border-y border-ink/10 py-3">
        <LikeButton postId={postId} liked={liked} likes={likes} onError={setError} />
        {!mine && (
          <a href={`/chats/new?post=${postId}`} className="ml-auto inline-flex h-10 items-center rounded-pill bg-ink px-5 text-[15px] text-paper hover:bg-ink/90">
            Message seller
          </a>
        )}
        <span className={mine ? "ml-auto" : undefined}>
          <SaveButton postId={postId} saved={saved} onError={setError} />
        </span>
      </div>
      {error && <p role="alert" className="text-sm">{error}</p>}
    </div>
  );
}
