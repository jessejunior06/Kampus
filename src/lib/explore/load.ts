import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { FeedOrder } from "@/lib/feed/cards";
import { loadCards, type FeedPage } from "@/lib/feed/load";
import { EXPLORE_PAGE_SIZE, type ExploreQuery } from "./query";

export type Campus = { id: string; name: string };

/**
 * One page of /explore results. `supabase` must be the signed-in user's client:
 * explore_page is SECURITY INVOKER, so RLS (published only, blocks both ways) applies.
 */
export async function loadExplore(supabase: SupabaseClient, userId: string, query: ExploreQuery): Promise<FeedPage> {
  const { data, error } = await supabase.rpc("explore_page", {
    p_query: query.q || null,
    p_category: query.category,
    p_campus: query.campus,
    p_offset: query.offset,
    p_limit: EXPLORE_PAGE_SIZE,
  });
  if (error) throw new Error(`explore_page failed: ${error.message}`);
  const order = (data ?? []) as FeedOrder[];
  const cards = await loadCards(supabase, userId, order);
  return { cards, nextOffset: order.length === EXPLORE_PAGE_SIZE ? query.offset + EXPLORE_PAGE_SIZE : null };
}

/** Active campuses for the filter, A to Z. */
export async function loadCampuses(supabase: SupabaseClient): Promise<Campus[]> {
  const { data, error } = await supabase.from("campuses").select("id, name").eq("is_active", true).order("name");
  if (error) throw new Error(`campuses failed: ${error.message}`);
  return data ?? [];
}
