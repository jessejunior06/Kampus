import { Bookmark, Heart } from "lucide-react";
import { PriceTag } from "@/components/ui/PriceTag";
import { cn } from "@/lib/cn";

export type PostCardData = {
  id: string;
  title: string;
  priceGhs: number | null;
  category: string;
  campus: string;
  sellerName: string;
  imageUrl?: string;
  postedAgo: string;
  likes: number;
  liked: boolean;
  saved: boolean;
};

function Avatar({ name }: { name: string }) {
  return (
    <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-full bg-ink/[0.08] text-sm font-medium">
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

/** Feed card (§8). Like uses the accent fill when active. */
export function PostCard({ post }: { post: PostCardData }) {
  return (
    <article className="overflow-hidden rounded border border-ink/10">
      <header className="flex items-center gap-3 p-3">
        <Avatar name={post.sellerName} />
        <div className="min-w-0">
          <p className="truncate font-medium">{post.sellerName}</p>
          <p className="truncate text-xs text-ink-soft">{post.category} · {post.campus}</p>
        </div>
      </header>
      <div className="aspect-square bg-ink/[0.05]">
        {post.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- signed Supabase URLs, see §10
          <img src={post.imageUrl} alt={post.title} className="h-full w-full object-cover" />
        )}
      </div>
      <div className="space-y-2 p-3">
        <h3 className="font-display text-xl font-bold leading-tight">{post.title}</h3>
        <div className="flex items-center justify-between">
          {post.priceGhs === null ? <span className="text-sm text-ink-soft">Ask for price</span> : <PriceTag price={post.priceGhs} size="sm" />}
          <span className="font-mono text-xs text-ink-soft">{post.postedAgo}</span>
        </div>
      </div>
      <footer className="flex items-center gap-2 border-t border-ink/10 p-3">
        <button aria-label={post.liked ? "Unlike" : "Like"} aria-pressed={post.liked} className="flex items-center gap-1 text-sm">
          <Heart aria-hidden strokeWidth={post.liked ? 2.4 : 1.8} className={cn("h-5 w-5", post.liked && "fill-accent text-accent")} />
          {post.likes}
        </button>
        <a href={`/chats/new?post=${post.id}`} className="ml-auto inline-flex h-8 items-center rounded-pill bg-ink px-4 text-sm text-paper hover:bg-ink/90">
          Message seller
        </a>
        <button aria-label={post.saved ? "Unsave" : "Save"} aria-pressed={post.saved}>
          <Bookmark aria-hidden strokeWidth={post.saved ? 2.4 : 1.8} className={cn("h-5 w-5", post.saved && "fill-ink")} />
        </button>
      </footer>
    </article>
  );
}
