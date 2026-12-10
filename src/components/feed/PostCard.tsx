"use client";
import { useState } from "react";
import Link from "next/link";
import { PriceTag } from "@/components/ui/PriceTag";
import { LikeButton, SaveButton } from "./EngageButtons";

export type PostCardData = {
  id: string;
  title: string;
  priceGhs: number | null;
  category: string;
  campus: string;
  sellerName: string;
  /** Links the seller's name to their profile. */
  authorId?: string;
  imageUrl?: string;
  postedAgo: string;
  likes: number;
  liked: boolean;
  saved: boolean;
  /** The viewer's own post: no "Message seller". */
  mine?: boolean;
};

const AVATAR_SIZES = { md: "h-9 w-9 text-sm", lg: "h-16 w-16 text-2xl" } as const;

export function Avatar({ name, size = "md" }: { name: string; size?: keyof typeof AVATAR_SIZES }) {
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-full bg-ink/[0.08] font-medium ${AVATAR_SIZES[size]}`}>
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

/** Feed card (§8). Like uses the accent fill when active. `live={false}` on /style. */
export function PostCard({ post, live = true }: { post: PostCardData; live?: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const href = `/posts/${post.id}`;
  return (
    <article className="overflow-hidden rounded border border-ink/10">
      <header className="flex items-center gap-3 p-3">
        <Avatar name={post.sellerName} />
        <div className="min-w-0">
          <p className="truncate font-medium">
            {post.authorId
              ? <Link href={post.mine ? "/profile" : `/profile/${post.authorId}`} className="hover:underline">{post.sellerName}</Link>
              : post.sellerName}
          </p>
          <p className="truncate text-xs text-ink-soft">{post.category} · {post.campus}</p>
        </div>
      </header>
      <Link href={href} className="block aspect-square bg-ink/[0.05]" tabIndex={-1} aria-hidden>
        {post.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URLs, see §10
          <img src={post.imageUrl} alt="" className="h-full w-full object-cover" />
        )}
      </Link>
      <div className="space-y-2 p-3">
        <h3 className="font-display text-xl font-bold leading-tight">
          <Link href={href} className="hover:underline">{post.title}</Link>
        </h3>
        <div className="flex items-center justify-between">
          {post.priceGhs === null ? <span className="text-sm text-ink-soft">Ask for price</span> : <PriceTag price={post.priceGhs} size="sm" />}
          <span className="font-mono text-xs text-ink-soft">{post.postedAgo}</span>
        </div>
      </div>
      <footer className="flex items-center gap-2 border-t border-ink/10 p-3">
        <LikeButton postId={post.id} liked={post.liked} likes={post.likes} live={live} onError={setError} />
        {!post.mine && (
          <a href={`/chats/new?post=${post.id}`} className="ml-auto inline-flex h-8 items-center rounded-pill bg-ink px-4 text-sm text-paper hover:bg-ink/90">
            Message seller
          </a>
        )}
        <span className={post.mine ? "ml-auto" : undefined}>
          <SaveButton postId={post.id} saved={post.saved} live={live} onError={setError} />
        </span>
      </footer>
      {error && <p role="alert" className="px-3 pb-3 text-sm">{error}</p>}
    </article>
  );
}
