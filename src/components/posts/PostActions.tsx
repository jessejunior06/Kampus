"use client";
import { useState } from "react";
import { LikeButton, SaveButton } from "@/components/feed/EngageButtons";

type Props = {
  postId: string; liked: boolean; likes: number; saved: boolean; mine: boolean;
  /** No "Message seller" once sold (or a request is found). */ sold?: boolean;
  /** The button's words: "Message seller", "I have this", "I found this"… (lib/board/kinds). */ messageLabel?: string;
};

/** Like, Message seller and Save for the post page. */
export function PostActions({ postId, liked, likes, saved, mine, sold = false, messageLabel = "Message seller" }: Props) {
  const canMessage = !mine && !sold;
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3 border-y border-ink/10 py-3">
        <LikeButton postId={postId} liked={liked} likes={likes} onError={setError} />
        {canMessage && (
          <a href={`/chats/new?post=${postId}`} className="ml-auto inline-flex h-10 items-center rounded-pill bg-ink px-5 text-[15px] text-paper hover:bg-ink/90">
            {messageLabel}
          </a>
        )}
        <span className={canMessage ? undefined : "ml-auto"}>
          <SaveButton postId={postId} saved={saved} onError={setError} />
        </span>
      </div>
      {error && <p role="alert" className="text-sm">{error}</p>}
    </div>
  );
}
