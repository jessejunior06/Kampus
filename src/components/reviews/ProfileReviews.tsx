import { ReportButton } from "@/components/safety/ReportFlow";
import { SectionHeader } from "@/components/ui/SectionHeader";
import type { ReviewView } from "@/lib/reviews/load";
import { ReviewItem } from "./ReviewItem";

type Props = { reviews: ReviewView[]; /** No report button on your own reviews. */ viewerId: string };

/** Newest reviews from confirmed handovers. Nothing when there are none. */
export function ProfileReviews({ reviews, viewerId }: Props) {
  if (reviews.length === 0) return null;
  return (
    <section id="reviews" className="scroll-mt-6 space-y-4">
      <SectionHeader title="Reviews" sub="only from confirmed handovers" />
      <ul className="divide-y divide-ink/10 rounded border border-ink/10">
        {reviews.map((r) => (
          <li key={r.id} className="flex items-start justify-between gap-3 p-4">
            <ReviewItem review={r} />
            {r.reviewerId !== viewerId && <ReportButton targetType="review" targetId={r.id} />}
          </li>
        ))}
      </ul>
    </section>
  );
}
