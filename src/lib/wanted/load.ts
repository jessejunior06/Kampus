import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PostCardData } from "@/components/feed/PostCard";
import type { FeedOrder } from "@/lib/feed/cards";
import { loadCards } from "@/lib/feed/load";

/**
 * "Looking for" requests still open (wanted_page, migration 27), newest first. The signed-in
 * user's client only: SECURITY INVOKER, so posts_read hides blocked people's requests.
 */
export async function loadWanted(
  supabase: SupabaseClient, viewerId: string, campusId: string | null, limit: number,
): Promise<PostCardData[]> {
  const { data, error } = await supabase.rpc("wanted_page", { p_campus: campusId, p_offset: 0, p_limit: limit });
  if (error) throw new Error(`wanted_page failed: ${error.message}`);
  return loadCards(supabase, viewerId, (data ?? []) as FeedOrder[]);
}
