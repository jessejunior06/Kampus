import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HandoverQr } from "@/components/handover/HandoverQr";
import { BackLink } from "@/components/layout/BackLink";
import { PriceTag } from "@/components/ui/PriceTag";
import { requireActiveAccount } from "@/lib/auth/account";
import { loadHandoverTarget } from "@/lib/handover/load";
import { isUuid } from "@/lib/posts/input";
import { createUserClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Handover code · SlydThru" };

const LINK = "inline-flex h-10 items-center rounded-pill bg-ink px-5 text-[15px] font-medium text-paper";

type Props = { searchParams: Promise<{ post?: string }> };

/** §9 /handover/new?post=ID: the buyer confirms the seller and post, then shows the QR. */
export default async function NewHandoverPage({ searchParams }: Props) {
  const { user } = await requireActiveAccount();
  const { post: postId } = await searchParams;
  if (!isUuid(postId)) notFound();
  const target = await loadHandoverTarget(await createUserClient(), user.id, postId);
  if (!target) notFound();

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-5 pb-10 pt-4">
      <BackLink href={`/posts/${target.post.id}`} label="Back to the post" />
      <h1 className="mt-4 font-display text-[28px] font-extrabold tracking-tight">Handover code</h1>

      <div className="mt-4 flex items-center justify-between gap-3 rounded border border-ink/10 p-4">
        <div className="min-w-0">
          <p className="truncate font-medium">{target.post.title}</p>
          <p className="text-sm text-ink-soft">Seller: {target.seller.name}</p>
        </div>
        {target.post.priceGhs !== null && <PriceTag price={target.post.priceGhs} size="sm" />}
      </div>

      <div className="mt-6">
        {target.mine ? (
          <div className="space-y-4">
            <p className="text-ink">This is your post. The buyer shows you their code, and you scan it.</p>
            <Link href="/handover/scan" className={LINK}>Scan a code</Link>
          </div>
        ) : !target.accepted ? (
          <div className="space-y-4">
            <p className="text-ink">
              You can make a code once {target.seller.name} has accepted your message request about this post.
            </p>
            <Link href={`/chats/new?post=${target.post.id}`} className={LINK}>Message the seller</Link>
          </div>
        ) : (
          <>
            <p className="mb-5 text-center text-ink">Show this to the seller when you receive the item.</p>
            <HandoverQr postId={target.post.id} />
          </>
        )}
      </div>
    </main>
  );
}
