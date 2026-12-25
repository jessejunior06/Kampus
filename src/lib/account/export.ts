import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Per section. A student's own history is far smaller; this only bounds a runaway query. */
const ROW_CAP = 5000;

/**
 * Everything SlydThru holds about one user, for "Download my data" (§9).
 * Runs on the user's own client, so RLS limits every read to their rows (§6).
 * Leaves out other people's words: received requests carry no note, and only
 * messages this user sent are included. Never includes storage paths of ID
 * documents, handover tokens or fingerprint hashes.
 */
export async function collectExport(supabase: SupabaseClient, userId: string): Promise<Record<string, unknown>> {
  const own = <T extends string>(table: string, columns: T, key: string) =>
    supabase.from(table).select(columns).eq(key, userId).limit(ROW_CAP);

  const [
    profile, posts, comments, likes, saved, socials, sent, received,
    messages, handovers, reports, verification, notifications, blocks, adds, reviews, reactions, alerts,
  ] = await Promise.all([
    supabase.from("profiles")
      .select("display_name, username, bio, city, tier, status, created_at, campus:campuses!campus_id(name)")
      .eq("id", userId).maybeSingle(),
    own("posts", "id, title, body, price_ghs, category, status, created_at, updated_at", "author_id"),
    own("comments", "id, post_id, body, status, created_at", "author_id"),
    own("post_likes", "post_id, created_at", "user_id"),
    own("saved_posts", "post_id, created_at", "user_id"),
    own("social_links", "platform, url, visibility, created_at", "user_id"),
    own("message_requests", "id, to_user_id, post_id, context_label, status, created_at, responded_at", "from_user_id"),
    own("message_requests", "id, from_user_id, post_id, status, created_at, responded_at", "to_user_id"),
    own("messages", "id, conversation_id, body, created_at, deleted_at", "sender_id"),
    supabase.from("handovers").select("id, post_id, buyer_id, seller_id, expires_at, confirmed_at, created_at")
      .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`).limit(ROW_CAP),
    own("reports", "id, target_type, target_id, reason, details, status, created_at", "reporter_id"),
    own("verification_submissions", "status, reviewed_at, review_notes, created_at", "user_id"),
    own("notifications", "type, payload, read_at, created_at", "user_id"),
    own("blocks", "blocked_id, created_at", "blocker_id"),
    // People you added (migration 21). Who added you is theirs to download, not yours.
    own("connections", "to_user_id, created_at", "from_user_id"),
    // Reviews you wrote (migration 28). Reviews of you are their authors' to download.
    own("reviews", "handover_id, reviewee_id, role, rating, body, status, created_at", "reviewer_id"),
    // Your reactions in chats (migration 29).
    own("message_reactions", "message_id, emoji, created_at", "user_id"),
    // Saved-search alerts (migration 30).
    own("search_alerts", "label, keywords, category, campus_id, created_at", "user_id"),
  ]);

  const results = {
    profile, posts, comments, likes, saved, social_links: socials,
    message_requests_sent: sent, message_requests_received: received, messages_sent: messages,
    handovers, reports_filed: reports, verification, notifications, blocks, people_added: adds,
    reviews_written: reviews, chat_reactions: reactions, search_alerts: alerts,
  };
  const failed = Object.entries(results).filter(([, r]) => r.error).map(([name]) => name);
  if (failed.length > 0) throw new Error(`export read failed: ${failed.join(", ")}`);
  return Object.fromEntries(Object.entries(results).map(([name, r]) => [name, r.data]));
}
