import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { FeedOrder } from "@/lib/feed/cards";
import { loadCards, type FeedPage } from "@/lib/feed/load";
import { PEOPLE_LIMIT } from "./people";
import { EXPLORE_PAGE_SIZE, type ExploreQuery } from "./query";
import { serverEnv } from "@/lib/env";
import { avatarUrl } from "@/lib/profile/avatar";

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

export type PersonResult = {
  id: string; username: string | null; displayName: string; campus: string | null; /** Seller confirmed (Tier 1+). */ confirmed: boolean;
  avatarUrl?: string;
};
type PersonRow = { id: string; username: string | null; display_name: string; tier: number; campus_name: string | null; avatar_path: string | null };

/**
 * People matching a search (migration 20). `supabase` must be the signed-in user's client:
 * search_people is SECURITY INVOKER, so RLS applies and blocked people never show, either way.
 */
export async function loadPeople(supabase: SupabaseClient, q: string): Promise<PersonResult[]> {
  if (q.replace(/^@/, "").trim() === "") return [];
  const { data, error } = await supabase.rpc("search_people", { p_query: q, p_offset: 0, p_limit: PEOPLE_LIMIT });
  if (error) throw new Error(`search_people failed: ${error.message}`);
  return ((data ?? []) as PersonRow[]).map((r) => ({
    id: r.id, username: r.username, displayName: r.display_name, campus: r.campus_name, confirmed: r.tier >= 1,
    avatarUrl: avatarUrl(serverEnv.supabaseUrl(), r.avatar_path),
  }));
}
