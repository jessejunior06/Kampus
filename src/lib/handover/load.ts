import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toPrice } from "@/lib/feed/cards";

// Every loader takes the signed-in user's client: RLS decides what they see (§6, migration 18).

function check(error: { message: string } | null, what: string) {
  if (error) throw new Error(`${what} failed: ${error.message}`);
}

export type HandoverTarget = {
  post: { id: string; title: string; priceGhs: number | null };
  seller: { id: string; name: string };
  /** The viewer wrote this post: they scan, they don't show a code. */
  mine: boolean;
  /** The seller accepted the viewer's message request about this post. */
  accepted: boolean;
};

type PostRow = {
  id: string; title: string; price_ghs: number | string | null; author_id: string;
  author: { display_name: string } | null;
};

/** What /handover/new needs. Null when the post isn't visible to this user. */
export async function loadHandoverTarget(
  supabase: SupabaseClient, userId: string, postId: string,
): Promise<HandoverTarget | null> {
  const [post, request] = await Promise.all([
    supabase.from("posts").select("id, title, price_ghs, author_id, author:profiles!author_id(display_name)")
      .eq("id", postId).eq("status", "published").maybeSingle<PostRow>(),
    supabase.from("message_requests").select("id")
      .eq("from_user_id", userId).eq("post_id", postId).eq("status", "accepted").limit(1).maybeSingle(),
  ]);
  check(post.error ?? request.error, "handover target");
  if (!post.data) return null;
  return {
    post: { id: post.data.id, title: post.data.title, priceGhs: toPrice(post.data.price_ghs) },
    seller: { id: post.data.author_id, name: post.data.author?.display_name ?? "SlydThru seller" },
    mine: post.data.author_id === userId,
    accepted: Boolean(request.data),
  };
}

export type Receipt = {
  id: string;
  role: "buyer" | "seller";
  other: { id: string; name: string };
  /** Null if the post was removed since. */
  post: { id: string; title: string; priceGhs: number | null } | null;
  postId: string;
  confirmedAt: string | null;
  expiresAt: string;
};

type HandoverRow = {
  id: string; post_id: string; buyer_id: string; seller_id: string;
  confirmed_at: string | null; expires_at: string;
};

/** One handover, seen by its buyer or seller. Null for anyone else (RLS). */
export async function loadReceipt(supabase: SupabaseClient, userId: string, id: string): Promise<Receipt | null> {
  // SECURITY: named columns only — the hashes aren't readable (migration 18)
  const { data: h, error } = await supabase.from("handovers")
    .select("id, post_id, buyer_id, seller_id, confirmed_at, expires_at").eq("id", id).maybeSingle<HandoverRow>();
  check(error, "handover");
  if (!h) return null;
  const role = h.buyer_id === userId ? "buyer" : "seller";
  const otherId = role === "buyer" ? h.seller_id : h.buyer_id;
  const [other, post] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", otherId).maybeSingle<{ display_name: string }>(),
    supabase.from("posts").select("id, title, price_ghs").eq("id", h.post_id)
      .maybeSingle<{ id: string; title: string; price_ghs: number | string | null }>(),
  ]);
  check(other.error ?? post.error, "handover details");
  return {
    id: h.id,
    role,
    other: { id: otherId, name: other.data?.display_name ?? "SlydThru student" },
    post: post.data ? { id: post.data.id, title: post.data.title, priceGhs: toPrice(post.data.price_ghs) } : null,
    postId: h.post_id,
    confirmedAt: h.confirmed_at,
    expiresAt: h.expires_at,
  };
}
