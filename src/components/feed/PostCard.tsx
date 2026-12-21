"use client";
import { useState } from "react";
import Link from "next/link";
import { SaleChip } from "@/components/posts/SaleChip";
import { PriceTag } from "@/components/ui/PriceTag";
import type { PostKind } from "@/lib/posts/input";
import type { SaleState } from "@/lib/posts/sale";
import { LikeButton, SaveButton } from "./EngageButtons";
import { PhotoCarousel } from "./PhotoCarousel";

export type PostCardData = {
  id: string;
  title: string;
  priceGhs: number | null;
  category: string;
  campus: string;
  sellerName: string;
  /** The seller's profile photo (migration 23). */
  sellerAvatarUrl?: string;
  /** Links the seller's name to their profile. */
  authorId?: string;
  /** The cover photo (the first of `photos`). */
  imageUrl?: string;
  /** Every public photo, cover first: the card swipes through them. */
  photos?: string[];
  postedAgo: string;
  likes: number;
  liked: boolean;
  saved: boolean;
  /** The viewer's own post: no "Message seller". */
  mine?: boolean;
  /** Migration 24. Sold posts have no "Message seller". */
  saleState?: SaleState;
  /** The description, when there is one: shown on noticeboard cards. */
  body?: string;
  /** Migration 27: "wanted" is a Looking for request; the price is a budget. */
  kind?: PostKind;
};

const AVATAR_SIZES = { md: "h-9 w-9 text-sm", lg: "h-16 w-16 text-2xl" } as const;

/** A profile photo, or the first letter of the name when there isn't one. */
export function Avatar({ name, src, size = "md" }: { name: string; src?: string; size?: keyof typeof AVATAR_SIZES }) {
  if (src) {
    // Decorative: the name is always shown next to it.
    // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URLs, see §10
    return <img src={src} alt="" loading="lazy" className={`shrink-0 rounded-full border border-ink/10 object-cover ${AVATAR_SIZES[size]}`} />;
  }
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
        <Avatar name={post.sellerName} src={post.sellerAvatarUrl} />
        <div className="min-w-0">
          <p className="truncate font-medium">
            {post.authorId
              ? <Link href={post.mine ? "/profile" : `/profile/${post.authorId}`} className="hover:underline">{post.sellerName}</Link>
              : post.sellerName}
          </p>
          <p className="truncate text-xs text-ink-soft">{post.category} · {post.campus}</p>
        </div>
      </header>
      <PhotoCarousel urls={post.photos ?? (post.imageUrl ? [post.imageUrl] : [])} title={post.title} href={href} />
      <div className="space-y-2 p-3">
        <h3 className="font-display text-xl font-bold leading-tight">
          <Link href={href} className="hover:underline">{post.title}</Link>
        </h3>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            {post.priceGhs === null ? <span className="text-sm text-ink-soft">Ask for price</span> : <PriceTag price={post.priceGhs} size="sm" />}
            {post.saleState && <SaleChip state={post.saleState} />}
          </span>
          <span className="font-mono text-xs text-ink-soft">{post.postedAgo}</span>
        </div>
      </div>
      <footer className="flex items-center gap-2 border-t border-ink/10 p-3">
        <LikeButton postId={post.id} liked={post.liked} likes={post.likes} live={live} onError={setError} />
        {!post.mine && post.saleState !== "sold" && (
          <a href={`/chats/new?post=${post.id}`} className="ml-auto inline-flex h-8 items-center rounded-pill bg-ink px-4 text-sm text-paper hover:bg-ink/90">
            Message seller
          </a>
        )}
        <span className={post.mine || post.saleState === "sold" ? "ml-auto" : undefined}>
          <SaveButton postId={post.id} saved={post.saved} live={live} onError={setError} />
        </span>
      </footer>
      {error && <p role="alert" className="px-3 pb-3 text-sm">{error}</p>}
    </article>
  );
}
