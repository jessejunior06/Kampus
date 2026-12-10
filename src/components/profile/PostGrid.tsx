import type { ReactNode } from "react";
import type { PostCardData } from "@/components/feed/PostCard";
import { ExploreCard } from "@/components/explore/ExploreCard";

type Props = { posts: PostCardData[]; label: string; empty: ReactNode };

/** Profile post grid: the /explore compact card, 2 columns on phones, 3 from tablet up. */
export function PostGrid({ posts, label, empty }: Props) {
  if (posts.length === 0) return <p className="text-sm text-ink-soft">{empty}</p>;
  return (
    <ul aria-label={label} className="grid grid-cols-2 gap-3 md:grid-cols-3">
      {posts.map((post) => (
        <li key={post.id} className="min-w-0">
          <ExploreCard post={post} />
        </li>
      ))}
    </ul>
  );
}
