import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cooldownMessage } from "@/lib/messages/input";
import { postsToday } from "./create";
import { POSTS_PER_DAY } from "./input";

/** What the app's posting screens need up front (§9 /create, /wanted/new, /board/new). */
export type ComposeInfo = {
  tier: number;
  campusId: string | null;
  /** The 24h new-account wait ("You can send messages in Xh"), which "Looking for" and the board share (migrations 27, 31). */
  cooldown: string | null;
  remaining: { offer: number; wanted: number; board: number };
};

type Profile = { tier: number; campus_id: string | null; can_send_messages_after: string };

/** Counts use the admin client, as /create does: they include held and removed posts, like the posts_limit trigger. */
export async function loadComposeInfo(user: SupabaseClient, admin: SupabaseClient, userId: string): Promise<ComposeInfo | null> {
  const { data, error } = await user.from("profiles").select("tier, campus_id, can_send_messages_after")
    .eq("id", userId).maybeSingle<Profile>();
  if (error) throw new Error(`compose profile failed: ${error.message}`);
  if (!data) return null;
  const [offer, wanted, board] = await Promise.all([
    postsToday(admin, userId, "offer"), postsToday(admin, userId, "wanted"), postsToday(admin, userId, "notice"),
  ]);
  const left = (n: number) => Math.max(0, POSTS_PER_DAY - n);
  return {
    tier: data.tier,
    campusId: data.campus_id,
    cooldown: cooldownMessage(new Date(data.can_send_messages_after), new Date()),
    remaining: { offer: left(offer), wanted: left(wanted), board: left(board) },
  };
}
