import Link from "next/link";
import type { PostCardData } from "@/components/feed/PostCard";
import { PriceTag } from "@/components/ui/PriceTag";

/** §9 /explore compact card: thumbnail, title, price, seller. The whole card opens the post. */
export function ExploreCard({ post }: { post: PostCardData }) {
  return (
    <Link href={`/posts/${post.id}`} className="block space-y-2 rounded border border-ink/10 p-2 hover:bg-ink/[0.03]">
      {post.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URLs, see §10
        <img src={post.imageUrl} alt="" loading="lazy" className="aspect-square w-full rounded-sm object-cover" />
      ) : (
        <span className="block aspect-square w-full rounded-sm bg-ink/[0.05]" />
      )}
      <p className="line-clamp-2 text-sm font-medium leading-snug">{post.title}</p>
      {post.priceGhs === null
        ? <p className="text-xs text-ink-soft">Ask for price</p>
        : <PriceTag price={post.priceGhs} size="sm" />}
      <p className="truncate text-xs text-ink-soft">{post.sellerName}</p>
    </Link>
  );
}
