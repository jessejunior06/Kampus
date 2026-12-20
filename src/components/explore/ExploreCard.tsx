import Link from "next/link";
import { Images } from "lucide-react";
import type { PostCardData } from "@/components/feed/PostCard";
import { SaleChip } from "@/components/posts/SaleChip";
import { PriceTag } from "@/components/ui/PriceTag";
import { budgetLabel } from "@/lib/wanted/budget";

/** §9 /explore compact card: thumbnail, title, price, seller. The whole card opens the post. */
export function ExploreCard({ post }: { post: PostCardData }) {
  // Instagram-style hint that the post has more photos to swipe through.
  const photoCount = post.photos?.length ?? 0;
  return (
    <Link href={`/posts/${post.id}`} className="block space-y-2 rounded border border-ink/10 p-2 hover:bg-ink/[0.03]">
      <span className="relative block">
        {post.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URLs, see §10
          <img src={post.imageUrl} alt="" loading="lazy" className="aspect-square w-full rounded-sm object-cover" />
        ) : (
          <span className="block aspect-square w-full rounded-sm bg-ink/[0.05]" />
        )}
        {post.saleState && <SaleChip state={post.saleState} kind={post.kind} className="absolute left-1.5 top-1.5" />}
        {photoCount > 1 && (
          <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-pill bg-ink/70 px-1.5 py-0.5 font-mono text-[11px] text-paper">
            <Images aria-hidden strokeWidth={2.4} className="h-3 w-3" />
            {photoCount}<span className="sr-only"> photos</span>
          </span>
        )}
      </span>
      <p className="line-clamp-2 text-sm font-medium leading-snug">{post.title}</p>
      {post.kind === "wanted"
        ? <p className="font-mono text-xs">{budgetLabel(post.priceGhs)}</p>
        : post.priceGhs === null
          ? <p className="text-xs text-ink-soft">Ask for price</p>
          : <PriceTag price={post.priceGhs} size="sm" />}
      <p className="truncate text-xs text-ink-soft">{post.sellerName}</p>
    </Link>
  );
}
