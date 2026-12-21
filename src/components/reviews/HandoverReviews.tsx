import { ReportButton } from "@/components/safety/ReportFlow";
import { ReviewForm } from "./ReviewForm";
import { ReviewItem } from "./ReviewItem";
import type { ReviewView } from "@/lib/reviews/load";

type Props = {
  handoverId: string;
  otherName: string;
  mine: ReviewView | null;
  theirs: ReviewView | null;
  /** Within 14 days of a confirmed handover. */
  open: boolean;
  /** "21 Dec": when reviews show even if only one is written. */
  revealOn: string;
  live?: boolean;
};

/** The receipt's review section: the form, or your review and theirs once revealed (migration 28). */
export function HandoverReviews({ handoverId, otherName, mine, theirs, open, revealOn, live = true }: Props) {
  if (!mine && !theirs && !open) return null;
  return (
    <section aria-labelledby="reviews-title" className="space-y-4 rounded border border-ink/10 p-5">
      <h2 id="reviews-title" className="font-display text-[22px] font-extrabold tracking-tight">Reviews</h2>
      {mine ? (
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-[0.1em] text-ink-soft">Your review</p>
          <ReviewItem review={mine} showReviewer={false} />
        </div>
      ) : open ? (
        <ReviewForm handoverId={handoverId} otherName={otherName} revealOn={revealOn} live={live} />
      ) : (
        <p className="text-sm text-ink-soft">Reviews closed 14 days after the handover.</p>
      )}
      <div className="space-y-1 border-t border-dashed border-ink/15 pt-4">
        <p className="text-xs font-medium uppercase tracking-[0.1em] text-ink-soft">{otherName}&apos;s review</p>
        {theirs ? (
          <div className="flex items-start justify-between gap-3">
            <ReviewItem review={theirs} showReviewer={false} />
            <ReportButton targetType="review" targetId={theirs.id} />
          </div>
        ) : (
          <p className="text-sm text-ink-soft">
            {mine
              ? open ? `Shows once ${otherName} writes one, or on ${revealOn}.` : `${otherName} didn't write one.`
              : open ? `Write yours to see theirs. Both show on ${revealOn} at the latest.` : `${otherName} didn't write one.`}
          </p>
        )}
      </div>
    </section>
  );
}
