import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PostCardData } from "@/components/feed/PostCard";
import type { Connection } from "@/lib/people/connection";
import { loadConnection } from "@/lib/people/load";
import { loadProfileReviews, type ReviewSummary, type ReviewView } from "@/lib/reviews/load";
import {
  isBlockedBetween, loadAuthorPosts, loadProfile, loadSavedPosts, loadSocialLinks,
  type ProfileView, type SocialLinkView,
} from "./load";

/** Newest reviews shown on a profile (migration 28), as on the website. */
const REVIEWS_SHOWN = 10;

/** Everything a profile screen shows: the same pieces /profile and /profile/[id] load. */
export type ProfileBundle = {
  profile: ProfileView;
  mine: boolean;
  posts: PostCardData[];
  links: SocialLinkView[];
  reviews: { summary: ReviewSummary; reviews: ReviewView[] };
  /** Someone else's profile only. */
  connection: Connection | null;
  /** Your own profile only: saves are private (RLS). */
  saved: PostCardData[] | null;
};

/**
 * A profile as this viewer may see it, or null (not found, closed, or blocked either way).
 * `supabase` must be the viewer's client, so RLS decides posts, links and saves (§6).
 */
export async function loadProfileBundle(
  supabase: SupabaseClient, viewerId: string, id: string,
): Promise<ProfileBundle | null> {
  const mine = id === viewerId;
  // SECURITY: a block either way hides the whole profile, like posts and messages (§14)
  if (!mine && (await isBlockedBetween(viewerId, id))) return null;
  const [profile, posts, links, reviews, connection, saved] = await Promise.all([
    loadProfile(supabase, id),
    loadAuthorPosts(supabase, viewerId, id),
    loadSocialLinks(supabase, id),
    loadProfileReviews(supabase, id, REVIEWS_SHOWN),
    mine ? null : loadConnection(supabase, id),
    mine ? loadSavedPosts(supabase, viewerId) : null,
  ]);
  if (!profile) return null;
  return { profile, mine, posts, links, reviews, connection, saved };
}
