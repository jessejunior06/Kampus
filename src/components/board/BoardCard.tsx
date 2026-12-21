import Link from "next/link";
import { Avatar, type PostCardData } from "@/components/feed/PostCard";
import { boardKindLabel, messageLabel } from "@/lib/board/kinds";
import { isBoardKind } from "@/lib/posts/input";

/** One noticeboard post (migration 31): Lost / Found / Notice, who, where, up to 2 photos. */
export function BoardCard({ post }: { post: PostCardData }) {
  const kind = isBoardKind(post.kind) ? post.kind : "notice";
  const photos = (post.photos ?? []).slice(0, 2);
  return (
    <article className="space-y-2 rounded border border-ink/10 p-3">
      <header className="flex items-center gap-2">
        <Avatar name={post.sellerName} src={post.sellerAvatarUrl} />
        <p className="min-w-0 flex-1 truncate text-sm">
          <span className="font-medium">{post.sellerName}</span>
          <span className="text-ink-soft"> · {post.campus}</span>
        </p>
        <span className="shrink-0 font-mono text-xs text-ink-soft">{post.postedAgo}</span>
      </header>
      <Link href={`/posts/${post.id}`} className="block space-y-1 hover:underline">
        <span className="block text-xs font-medium uppercase tracking-[0.1em] text-ink-soft">{boardKindLabel(kind)}</span>
        <span className="block font-display text-xl font-bold leading-tight">{post.title}</span>
      </Link>
      {/* The description, cut to 3 lines; the full text is on the post page. */}
      {post.body && <p className="line-clamp-3 whitespace-pre-line break-words text-[15px] text-ink-soft">{post.body}</p>}
      <div className="flex items-center gap-3">
        {photos.length > 0 && (
          <span className="flex gap-1.5">
            {photos.map((url) => (
              // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URLs, see §10
              <img key={url} src={url} alt="" loading="lazy" className="h-12 w-12 rounded-sm border border-ink/10 object-cover" />
            ))}
          </span>
        )}
        {post.mine
          ? <span className="ml-auto text-sm text-ink-soft">Yours</span>
          : (
            <Link href={`/chats/new?post=${post.id}`}
              className="ml-auto inline-flex h-8 shrink-0 items-center rounded-pill bg-ink px-4 text-sm text-paper hover:bg-ink/90">
              {messageLabel(kind)}
            </Link>
          )}
      </div>
    </article>
  );
}
