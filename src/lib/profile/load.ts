import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PostCardData } from "@/components/feed/PostCard";
import type { FeedOrder } from "@/lib/feed/cards";
import { loadCards } from "@/lib/feed/load";
import { memberSince } from "@/lib/messages/input";
import { serverEnv } from "@/lib/env";
import { avatarUrl } from "@/lib/profile/avatar";
import { createAdminClient } from "@/lib/supabase/admin";
import { PLATFORMS, type Platform, type Visibility } from "./socials";

// Every loader takes the signed-in user's client, so RLS decides what they see (§6).

/** Posts shown on a profile. Older ones are a search away on /explore. */
export const PROFILE_POST_LIMIT = 24;

export type ProfileView = {
  id: string;
  name: string;
  /** Null for accounts made before usernames that haven't picked one yet. */
  username: string | null;
  /** Profile photo (migration 23). */
  avatarUrl?: string;
  campus: string;
  memberSince: string;
  bio: string | null;
  tier: 0 | 1 | 2;
  /** Confirmed handovers as seller. Only counted for Tier 2 (§3). */
  handovers: number;
};

export type SocialLinkView = { platform: Platform; url: string; visibility: Visibility };

type ProfileRow = {
  id: string; display_name: string; username: string | null; avatar_path: string | null; bio: string | null; tier: number; status: string; created_at: string;
  campus: { name: string } | null;
};

const toTier = (n: number): 0 | 1 | 2 => (n === 2 ? 2 : n === 1 ? 1 : 0);

function check(error: { message: string } | null, what: string) {
  if (error) throw new Error(`${what} failed: ${error.message}`);
}

/** Confirmed handovers as seller. handovers RLS only shows a buyer or seller their own rows. */
async function countHandovers(userId: string): Promise<number> {
  // SECURITY: admin read, aggregate count only, keyed on a profile the viewer can already see
  const { count, error } = await createAdminClient().from("handovers")
    .select("id", { count: "exact", head: true })
    .eq("seller_id", userId).not("confirmed_at", "is", null);
  check(error, "handover count");
  return count ?? 0;
}

/** A profile, or null if it doesn't exist or the account isn't active. */
export async function loadProfile(supabase: SupabaseClient, userId: string): Promise<ProfileView | null> {
  const { data, error } = await supabase.from("profiles")
    .select("id, display_name, username, avatar_path, bio, tier, status, created_at, campus:campuses!campus_id(name)")
    .eq("id", userId).maybeSingle<ProfileRow>();
  check(error, "profile");
  if (!data || data.status !== "active") return null;
  const stored = toTier(data.tier);
  // §3: Tier 2 is derived from confirmed handovers, never a manual tier change.
  // A confirmed student (Tier 1+) with at least one shows "N handovers".
  const handovers = stored >= 1 ? await countHandovers(data.id) : 0;
  return {
    id: data.id,
    name: data.display_name,
    username: data.username,
    avatarUrl: avatarUrl(serverEnv.supabaseUrl(), data.avatar_path),
    campus: data.campus?.name ?? "No campus set",
    memberSince: memberSince(data.created_at),
    bio: data.bio?.trim() || null,
    tier: handovers > 0 ? 2 : stored === 2 ? 1 : stored,
    handovers,
  };
}

/**
 * True when either person blocked the other. The viewer can only read their
 * own blocks, so the other direction needs the admin client.
 */
export async function isBlockedBetween(viewerId: string, otherId: string): Promise<boolean> {
  // SECURITY: both ids are validated uuids (session + isUuid), never free text in the filter
  const { count, error } = await createAdminClient().from("blocks")
    .select("blocker_id", { count: "exact", head: true })
    .or(`and(blocker_id.eq.${viewerId},blocked_id.eq.${otherId}),and(blocker_id.eq.${otherId},blocked_id.eq.${viewerId})`);
  check(error, "block check");
  return (count ?? 0) > 0;
}

/** Someone's published posts, newest first, as cards. */
export async function loadAuthorPosts(supabase: SupabaseClient, viewerId: string, authorId: string): Promise<PostCardData[]> {
  const { data, error } = await supabase.from("posts").select("id")
    .eq("author_id", authorId).eq("status", "published").eq("kind", "offer")
    .order("created_at", { ascending: false }).limit(PROFILE_POST_LIMIT);
  check(error, "profile posts");
  // Profile grids don't show like counts, so the ranking count isn't needed.
  const order: FeedOrder[] = (data ?? []).map((r) => ({ id: r.id, like_count: 0 }));
  return loadCards(supabase, viewerId, order);
}

/** The viewer's saved posts, most recently saved first. RLS drops ones that were hidden or blocked. */
export async function loadSavedPosts(supabase: SupabaseClient, userId: string): Promise<PostCardData[]> {
  const { data, error } = await supabase.from("saved_posts").select("post_id")
    .eq("user_id", userId).order("created_at", { ascending: false }).limit(PROFILE_POST_LIMIT);
  check(error, "saved posts");
  const order: FeedOrder[] = (data ?? []).map((r) => ({ id: r.post_id, like_count: 0 }));
  return loadCards(supabase, userId, order);
}

/** Social links this viewer may see, in §9 order. socials_read RLS applies the owner's visibility. */
export async function loadSocialLinks(supabase: SupabaseClient, userId: string): Promise<SocialLinkView[]> {
  const { data, error } = await supabase.from("social_links").select("platform, url, visibility")
    .eq("user_id", userId).returns<SocialLinkView[]>();
  check(error, "social links");
  const rows = data ?? [];
  return PLATFORMS.flatMap((p) => rows.filter((r) => r.platform === p));
}
