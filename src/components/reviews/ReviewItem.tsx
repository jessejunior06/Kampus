import Link from "next/link";
import { Avatar } from "@/components/feed/PostCard";
import type { ReviewView } from "@/lib/reviews/load";
import { stars } from "@/lib/reviews/input";

/** One review: stars, the line, and who wrote it (linked unless it's "You"). */
export function ReviewItem({ review, showReviewer = true }: { review: ReviewView; showReviewer?: boolean }) {
  return (
    <div className="space-y-1">
      <p className="flex items-center gap-2">
        <span aria-label={`${review.rating} out of 5`} className="font-mono text-sm tracking-[0.1em] text-ink">{stars(review.rating)}</span>
        <span className="text-xs text-ink-soft">{review.role === "buyer" ? "as buyer" : "as seller"}</span>
      </p>
      {review.body && <p className="text-[15px]">{review.body}</p>}
      {showReviewer && (
        <Link href={`/profile/${review.reviewerId}`} className="flex items-center gap-2 text-sm text-ink-soft hover:text-ink">
          <Avatar name={review.reviewerName} src={review.avatarUrl} />
          {review.reviewerName}
        </Link>
      )}
    </div>
  );
}
