import type { Metadata } from "next";
import { isBoardKind } from "@/lib/posts/input";
import { backHref, boardKindLabel, editLabel, messageLabel } from "@/lib/board/kinds";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Avatar } from "@/components/feed/PostCard";
import { PhotoCarousel } from "@/components/feed/PhotoCarousel";
import { Comments } from "@/components/posts/Comments";
import { PostActions } from "@/components/posts/PostActions";
import { SaleChip } from "@/components/posts/SaleChip";
import { SaleControl } from "@/components/posts/SaleControl";
import { SafetyMenu } from "@/components/safety/SafetyMenu";
import { PriceTag } from "@/components/ui/PriceTag";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { requireActiveAccount } from "@/lib/auth/account";
import { loadPostDetail } from "@/lib/posts/detail";
import { isUuid } from "@/lib/posts/input";
import { createUserClient } from "@/lib/supabase/server";
import { budgetLabel } from "@/lib/wanted/budget";

export const metadata: Metadata = { title: "Post · SlydThru" };
export const dynamic = "force-dynamic";

/** A single post: all photos, description, like/save/message, comments. */
export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireActiveAccount();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  // SECURITY: user client only — RLS decides whether this viewer may see the post (§6)
  const detail = await loadPostDetail(await createUserClient(), user.id, id);
  if (!detail) notFound();
  const { post, comments } = detail;
  const wanted = post.kind === "wanted";
  const board = isBoardKind(post.kind) ? post.kind : null;
  const back = backHref(post.kind);

  return (
    <main className="mx-auto max-w-md space-y-5 px-4 pb-16 pt-4">
      <Link href={back} aria-label={wanted ? "Back to Looking for" : board ? "Back to the board" : "Back to the feed"} className="-ml-2 inline-flex rounded-pill p-2 hover:bg-ink/[0.06]">
        <ArrowLeft aria-hidden strokeWidth={1.8} className="h-6 w-6" />
      </Link>
      <header className="flex items-center gap-3">
        <Avatar name={post.sellerName} src={post.sellerAvatarUrl} />
        <div className="min-w-0">
          <p className="truncate font-medium">
            <Link href={post.mine ? "/profile" : `/profile/${post.authorId}`} className="hover:underline">{post.sellerName}</Link>
          </p>
          <p className="truncate text-xs text-ink-soft">{board ? post.campus : `${post.category} · ${post.campus}`}</p>
        </div>
        <span className="ml-auto shrink-0 font-mono text-xs text-ink-soft">{post.postedAgo}{post.edited && " · Edited"}</span>
        {!post.mine && (
          <SafetyMenu report={{ targetType: "post", targetId: post.id }}
            block={{ userId: post.authorId, name: post.sellerName, after: back }} />
        )}
      </header>
      {post.photos.length > 0 && <PhotoCarousel urls={post.photos} title={post.title} framed />}
      <div className="space-y-3">
        {(wanted || board) && (
          <p className="text-xs font-medium uppercase tracking-[0.1em] text-ink-soft">{board ? boardKindLabel(board) : "Looking for"}</p>
        )}
        <h1 className="font-display text-[28px] font-extrabold leading-tight tracking-tight">{post.title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          {board ? null : wanted
            ? <p className="font-mono text-sm">{budgetLabel(post.priceGhs)}</p>
            : post.priceGhs === null ? <p className="text-sm text-ink-soft">Ask for price</p> : <PriceTag price={post.priceGhs} />}
          <SaleChip state={post.saleState} kind={post.kind} />
        </div>
        {post.body && <p className="whitespace-pre-line break-words text-ink">{post.body}</p>}
      </div>
      {post.mine && (
        <section aria-label="Manage your post" className="space-y-3 rounded border border-ink/10 p-4">
          <SaleControl postId={post.id} initial={post.saleState} kind={post.kind} />
          <Link href={`/posts/${post.id}/edit`} className="inline-flex h-9 items-center rounded-pill border border-ink/20 px-4 text-sm font-medium hover:bg-ink/[0.06]">
            {editLabel(post.kind)}
          </Link>
        </section>
      )}
      <PostActions postId={post.id} liked={post.liked} likes={post.likes} saved={post.saved} mine={post.mine}
        sold={post.saleState === "sold"} messageLabel={messageLabel(post.kind)} />
      <SectionHeader title="Comments" sub={comments.length === 1 ? "1 comment" : `${comments.length} comments`} />
      <Comments postId={post.id} initial={comments} />
    </main>
  );
}
