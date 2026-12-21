import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PostCardData } from "@/components/feed/PostCard";
import type { FeedOrder } from "@/lib/feed/cards";
import { loadCards } from "@/lib/feed/load";
import type { BoardKind } from "@/lib/posts/input";

/**
 * Open board posts from the last 14 days (board_page, migration 31), newest first.
 * The signed-in user's client only: SECURITY INVOKER, so RLS and blocks apply.
 */
export async function loadBoard(
  supabase: SupabaseClient, viewerId: string, kind: BoardKind | null, campusId: string | null, limit: number,
): Promise<PostCardData[]> {
  const { data, error } = await supabase.rpc("board_page", { p_kind: kind, p_campus: campusId, p_offset: 0, p_limit: limit });
  if (error) throw new Error(`board_page failed: ${error.message}`);
  return loadCards(supabase, viewerId, (data ?? []) as FeedOrder[]);
}
