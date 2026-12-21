import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PostCardData } from "@/components/feed/PostCard";
import { serverEnv } from "@/lib/env";
import { toCards, type FeedOrder, type FeedRow } from "./cards";
import { PAGE_SIZE, type FeedQuery } from "./query";

export type FeedPage = { cards: PostCardData[]; nextOffset: number | null };

// Embeds name the FK column: posts reach profiles several ways (likes, saves, comments).
const CARD_COLUMNS =
  "id, title, body, price_ghs, category, created_at, media, author_id, sale_state, kind, campus:campuses!campus_id(name), author:profiles!author_id(display_name, avatar_path)";

const postIds = (rows: Array<{ post_id: string }> | null) => new Set((rows ?? []).map((r) => r.post_id));

/**
 * One page of the home feed. `supabase` must be the signed-in user's client:
 * feed_page is SECURITY INVOKER, so RLS (published only, blocks both ways) applies.
 */
export async function loadFeed(supabase: SupabaseClient, userId: string, { mode, offset }: FeedQuery): Promise<FeedPage> {
  const { data, error } = await supabase.rpc("feed_page", { p_mode: mode, p_offset: offset, p_limit: PAGE_SIZE });
  if (error) throw new Error(`feed_page failed: ${error.message}`);
  const order = (data ?? []) as FeedOrder[];
  const cards = await loadCards(supabase, userId, order);
  return { cards, nextOffset: order.length === PAGE_SIZE ? offset + PAGE_SIZE : null };
}

/**
 * Cards for posts already ranked by an RPC (feed_page, explore_page), in that
 * order. Same RLS rule: `supabase` must be the signed-in user's client.
 */
export async function loadCards(supabase: SupabaseClient, userId: string, order: FeedOrder[]): Promise<PostCardData[]> {
  if (order.length === 0) return [];
  const ids = order.map((o) => o.id);
  const [posts, likes, saves] = await Promise.all([
    supabase.from("posts").select(CARD_COLUMNS).in("id", ids).returns<FeedRow[]>(),
    supabase.from("post_likes").select("post_id").eq("user_id", userId).in("post_id", ids),
    supabase.from("saved_posts").select("post_id").eq("user_id", userId).in("post_id", ids),
  ]);
  const failed = posts.error ?? likes.error ?? saves.error;
  if (failed) throw new Error(`feed cards failed: ${failed.message}`);

  return toCards({
    order,
    rows: posts.data ?? [],
    liked: postIds(likes.data),
    saved: postIds(saves.data),
    supabaseUrl: serverEnv.supabaseUrl(),
    viewerId: userId,
    now: new Date(),
  });
}

/** §9 info line: the seller has an open, unexpired handover to confirm. */
export async function hasOpenHandover(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const { count } = await supabase
    .from("handovers")
    .select("id", { count: "exact", head: true })
    .eq("seller_id", userId)
    .is("confirmed_at", null)
    .gt("expires_at", new Date().toISOString());
  return (count ?? 0) > 0;
}
