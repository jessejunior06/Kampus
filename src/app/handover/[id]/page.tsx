import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/layout/BackLink";
import { HandoverReviews } from "@/components/reviews/HandoverReviews";
import { ReportButton } from "@/components/safety/ReportFlow";
import { PriceTag } from "@/components/ui/PriceTag";
import { requireActiveAccount } from "@/lib/auth/account";
import { canReportIssue, receiptTime } from "@/lib/handover/input";
import { loadReceipt } from "@/lib/handover/load";
import { isUuid } from "@/lib/posts/input";
import { canReview, revealDate } from "@/lib/reviews/input";
import { loadHandoverReviews } from "@/lib/reviews/load";
import { createUserClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Handover receipt · SlydThru" };

type Props = { params: Promise<{ id: string }> };

/** The receipt both people see once the seller confirms. RLS limits it to them. */
export default async function HandoverReceiptPage({ params }: Props) {
  const { user } = await requireActiveAccount();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createUserClient();
  const receipt = await loadReceipt(supabase, user.id, id);
  if (!receipt) notFound();
  const reviews = receipt.confirmedAt
    ? await loadHandoverReviews(supabase, user.id, receipt.id, receipt.other.name)
    : { mine: null, theirs: null };

  const { confirmedAt } = receipt;
  const otherLabel = receipt.role === "buyer" ? "Seller" : "Buyer";

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-5 pb-10 pt-4">
      <BackLink href="/" label="Back to the feed" />
      <h1 className="mt-4 font-display text-[28px] font-extrabold tracking-tight">
        {confirmedAt ? "Handover confirmed" : "Not confirmed yet"}
      </h1>

      <section className="mt-5 space-y-4 rounded border border-dashed border-ink/20 p-5">
        {confirmedAt ? (
          <p className="font-mono text-sm">Confirmed at {receiptTime(confirmedAt)}</p>
        ) : (
          <p className="text-sm text-ink-soft">The seller hasn&apos;t scanned this code.</p>
        )}
        <div className="flex items-center justify-between gap-3 border-t border-dashed border-ink/15 pt-4">
          {receipt.post ? (
            <Link href={`/posts/${receipt.post.id}`} className="min-w-0 truncate font-medium text-indigo">
              {receipt.post.title}
            </Link>
          ) : (
            <p className="text-ink-soft">This post was removed.</p>
          )}
          {receipt.post?.priceGhs != null && <PriceTag price={receipt.post.priceGhs} size="sm" />}
        </div>
        <p className="text-sm">
          {otherLabel}:{" "}
          <Link href={`/profile/${receipt.other.id}`} className="text-indigo">{receipt.other.name}</Link>
        </p>
        <p className="font-mono text-xs text-ink-soft">Receipt {receipt.id.slice(0, 8)}</p>
      </section>

      {confirmedAt && (
        <div className="mt-5">
          <HandoverReviews handoverId={receipt.id} otherName={receipt.other.name} mine={reviews.mine} theirs={reviews.theirs}
            open={canReview(confirmedAt, new Date())} revealOn={revealDate(confirmedAt)} />
        </div>
      )}

      <p className="mt-4 text-sm text-ink-soft">
        SlydThru records that the item changed hands. It doesn&apos;t hold or refund money.
      </p>

      {confirmedAt && canReportIssue(confirmedAt, new Date()) && (
        <div className="mt-5 flex items-center justify-between gap-3">
          <p className="text-sm text-ink-soft">Something wrong with this handover? You can report it for 24 hours.</p>
          <ReportButton targetType="user" targetId={receipt.other.id} />
        </div>
      )}
    </main>
  );
}
