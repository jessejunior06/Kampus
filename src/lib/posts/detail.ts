import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";
import { avatarUrl } from "@/lib/profile/avatar";
import type { PostKind } from "@/lib/posts/input";
import { toSaleState, type SaleState } from "@/lib/posts/sale";
import { photoUrls, timeAgo, toPrice, type FeedRow } from "@/lib/feed/cards";
import { toCommentView, type CommentRow, type CommentView } from "./engagement";

/** Most comments shown on one post. Older ones beyond this aren't loaded. */
const COMMENT_LIMIT = 200;

export type PostDetail = {
  id: string;
  title: string;
  body: string | null;
  priceGhs: number | null;
  category: string;
  campus: string;
  sellerName: string;
  sellerAvatarUrl?: string;
  authorId: string;
  photos: string[];
  postedAgo: string;
  likes: number;
  liked: boolean;
  saved: boolean;
  mine: boolean;
  saleState: SaleState;
  kind: PostKind;
  /** Set when the author changed the text (migration 24). */
  edited: boolean;
};

type DetailRow = FeedRow & { body: string | null; edited_at: string | null };

const POST_COLUMNS =
  "id, title, body, price_ghs, category, created_at, media, author_id, sale_state, kind, edited_at, campus:campuses!campus_id(name), author:profiles!author_id(display_name, avatar_path)";
const COMMENT_COLUMNS = "id, body, created_at, author_id, author:profiles!author_id(display_name)";

/**
 * One post with its photos and comments, as the signed-in user may see it.
 * `supabase` must be the user's client: RLS hides hidden posts, blocked
 * people, and their comments. Null means "not found" for this viewer.
 */
export async function loadPostDetail(
  supabase: SupabaseClient, userId: string, postId: string,
): Promise<{ post: PostDetail; comments: CommentView[] } | null> {
  const { data: row, error } = await supabase.from("posts").select(POST_COLUMNS).eq("id", postId).maybeSingle<DetailRow>();
  if (error) throw new Error(`post detail failed: ${error.message}`);
  if (!row) return null;

  const [likes, liked, saved, comments] = await Promise.all([
    supabase.from("post_likes").select("post_id", { count: "exact", head: true }).eq("post_id", postId),
    supabase.from("post_likes").select("post_id").eq("post_id", postId).eq("user_id", userId).maybeSingle(),
    supabase.from("saved_posts").select("post_id").eq("post_id", postId).eq("user_id", userId).maybeSingle(),
    supabase.from("comments").select(COMMENT_COLUMNS).eq("post_id", postId)
      .order("created_at", { ascending: true }).limit(COMMENT_LIMIT).returns<CommentRow[]>(),
  ]);
  const failed = likes.error ?? liked.error ?? saved.error ?? comments.error;
  if (failed) throw new Error(`post detail failed: ${failed.message}`);

  const now = new Date();
  return {
    post: {
      id: row.id,
      title: row.title,
      body: row.body,
      priceGhs: toPrice(row.price_ghs),
      category: row.category,
      campus: row.campus?.name ?? "Any campus",
      sellerName: row.author?.display_name ?? "Kampus seller",
      sellerAvatarUrl: avatarUrl(serverEnv.supabaseUrl(), row.author?.avatar_path),
      authorId: row.author_id,
      photos: photoUrls(serverEnv.supabaseUrl(), row.media),
      postedAgo: timeAgo(row.created_at, now),
      likes: likes.count ?? 0,
      liked: Boolean(liked.data),
      saved: Boolean(saved.data),
      mine: row.author_id === userId,
      saleState: toSaleState(row.sale_state),
      kind: row.kind === "wanted" ? "wanted" : "offer",
      edited: row.edited_at !== null,
    },
    comments: (comments.data ?? []).map((c) => toCommentView(c, userId, now)),
  };
}
