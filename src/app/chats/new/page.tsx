import type { Metadata } from "next";
import { closedMessage } from "@/lib/board/kinds";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Avatar } from "@/components/feed/PostCard";
import { NewRequestForm, SENT_COPY } from "@/components/messages/NewRequestForm";
import { PriceTag } from "@/components/ui/PriceTag";
import { requireActiveAccount } from "@/lib/auth/account";
import { loadCooldown, loadRequestTarget } from "@/lib/messages/load";
import { isUuid } from "@/lib/posts/input";
import { createUserClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Message seller · SlydThru" };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ post?: string }> };

/** §9 /chats/new?post=ID — send a message request about a post. */
export default async function NewRequestPage({ searchParams }: Props) {
  const { user } = await requireActiveAccount();
  const { post: postId } = await searchParams;
  if (!isUuid(postId)) notFound();
  // SECURITY: user client only — RLS hides posts this viewer may not see (§6)
  const supabase = await createUserClient();
  const [target, cooldown] = await Promise.all([
    loadRequestTarget(supabase, user.id, postId),
    loadCooldown(supabase, user.id),
  ]);
  if (!target) notFound();
  if (target.existing?.conversationId) redirect(`/chats/${target.existing.conversationId}`);

  const { post, seller, mine, sold, kind, existing } = target;
  let state: ReactNode = <NewRequestForm postId={post.id} disabled={cooldown !== null} />;
  if (mine) state = <p className="text-ink-soft">This is your post. Buyers message you from here.</p>;
  else if (sold && !existing) {
    state = <p className="text-ink-soft">{kind === "offer" ? "This has been sold. Search for something similar on Explore." : closedMessage(kind)}</p>;
  }
  else if (existing?.status === "pending") state = <p className="font-medium">{SENT_COPY}</p>;
  else if (existing) state = <p className="text-ink-soft">{seller.name} didn&apos;t accept this request.</p>;

  return (
    <main className="mx-auto max-w-md space-y-6 px-4 pb-16 pt-4">
      <Link href={`/posts/${post.id}`} aria-label="Back to the post" className="-ml-2 inline-flex rounded-pill p-2 hover:bg-ink/[0.06]">
        <ArrowLeft aria-hidden strokeWidth={1.8} className="h-6 w-6" />
      </Link>
      <header className="flex items-center gap-3">
        <Avatar name={seller.name} src={seller.avatarUrl} />
        <div>
          <h1 className="font-display text-[24px] font-extrabold leading-tight tracking-tight">{seller.name}</h1>
          <p className="text-sm text-ink-soft">{seller.campus} · member since {seller.memberSince}</p>
        </div>
      </header>
      <Link href={`/posts/${post.id}`} className="flex items-center gap-3 rounded border border-ink/10 p-3">
        {post.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URLs, see §10
          <img src={post.imageUrl} alt="" className="h-16 w-16 rounded-sm object-cover" />
        ) : (
          <span className="h-16 w-16 rounded-sm bg-ink/[0.05]" />
        )}
        <div className="min-w-0 space-y-1.5">
          <p className="truncate font-medium">{post.title}</p>
          {post.priceGhs !== null && <PriceTag price={post.priceGhs} size="sm" />}
        </div>
      </Link>
      {cooldown && !mine && !existing && <p className="text-sm text-ink-soft">{cooldown}</p>}
      {state}
    </main>
  );
}
