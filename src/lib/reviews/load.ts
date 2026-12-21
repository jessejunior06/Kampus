import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";
import { avatarUrl } from "@/lib/profile/avatar";

// The signed-in user's client only: reviews_read RLS keeps unrevealed reviews hidden (migration 28).

export type ReviewView = {
  id: string;
  rating: number;
  body: string | null;
  /** The reviewer's side of the handover. */
  role: "buyer" | "seller";
  createdAt: string;
  reviewerId: string;
  reviewerName: string;
  reviewerUsername?: string | null;
  avatarUrl?: string;
};

export type ReviewSummary = { count: number; average: number | null };

type ListRow = {
  id: string; rating: number; body: string | null; role: string; created_at: string;
  reviewer_id: string; reviewer_name: string; reviewer_username: string | null; reviewer_avatar: string | null;
};

function check(error: { message: string } | null, what: string) {
  if (error) throw new Error(`${what} failed: ${error.message}`);
}

/** What a profile shows: "4.8 · 12 reviews" (one per reviewer) and the newest few. */
export async function loadProfileReviews(
  supabase: SupabaseClient, userId: string, limit: number,
): Promise<{ summary: ReviewSummary; reviews: ReviewView[] }> {
  const [summary, list] = await Promise.all([
    supabase.rpc("review_summary", { p_user: userId }).maybeSingle<{ review_count: number; average: number | string | null }>(),
    supabase.rpc("review_list", { p_user: userId, p_limit: limit }),
  ]);
  check(summary.error ?? list.error, "reviews");
  const avg = summary.data?.average;
  return {
    summary: { count: summary.data?.review_count ?? 0, average: avg === null || avg === undefined ? null : Number(avg) },
    reviews: ((list.data ?? []) as ListRow[]).map((r) => ({
      id: r.id, rating: r.rating, body: r.body, role: r.role === "seller" ? "seller" : "buyer", createdAt: r.created_at,
      reviewerId: r.reviewer_id, reviewerName: r.reviewer_name, reviewerUsername: r.reviewer_username,
      avatarUrl: avatarUrl(serverEnv.supabaseUrl(), r.reviewer_avatar),
    })),
  };
}

type HandoverRow = { id: string; rating: number; body: string | null; role: string; created_at: string; reviewer_id: string };

/** The viewer's own review of this handover, and the other person's once it's revealed. */
export async function loadHandoverReviews(
  supabase: SupabaseClient, userId: string, handoverId: string, otherName: string,
): Promise<{ mine: ReviewView | null; theirs: ReviewView | null }> {
  const { data, error } = await supabase.from("reviews")
    .select("id, rating, body, role, created_at, reviewer_id").eq("handover_id", handoverId).returns<HandoverRow[]>();
  check(error, "handover reviews");
  const toView = (r: HandoverRow, name: string): ReviewView => ({
    id: r.id, rating: r.rating, body: r.body, role: r.role === "seller" ? "seller" : "buyer",
    createdAt: r.created_at, reviewerId: r.reviewer_id, reviewerName: name,
  });
  const mine = (data ?? []).find((r) => r.reviewer_id === userId);
  const theirs = (data ?? []).find((r) => r.reviewer_id !== userId);
  return { mine: mine ? toView(mine, "You") : null, theirs: theirs ? toView(theirs, otherName) : null };
}
