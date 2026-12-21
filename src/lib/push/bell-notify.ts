import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { pushForBell, type BellPushType } from "./bell";
import { sendPush, vapidFromEnv } from "./send";

// Sends pushes for bell rows the database wrote moments ago (decided by the user,
// 2026-12-21). Every id comes from a row the route just wrote under RLS, never the
// client. Errors are swallowed: a push failing must never fail the like or post.

type Admin = ReturnType<typeof createAdminClient>;
type Row = { id: string; user_id: string; type: string; payload: Record<string, unknown>; created_at: string };

/** Rows written by this request: newer than this, unread. */
const RECENT_MS = 60_000;
/** Comments: at most one push per post per person in this window. */
const COMMENT_GAP_MS = 30 * 60_000;

type Filter = { types: BellPushType[]; key: "post_id" | "handover_id"; id: string; match?: Record<string, string> };

async function recentRows(admin: Admin, f: Filter): Promise<Row[]> {
  let query = admin.from("notifications").select("id, user_id, type, payload, created_at")
    .in("type", f.types).eq(`payload->>${f.key}`, f.id).is("read_at", null)
    .gte("created_at", new Date(Date.now() - RECENT_MS).toISOString());
  for (const [k, v] of Object.entries(f.match ?? {})) query = query.eq(`payload->>${k}`, v);
  const { data, error } = await query.returns<Row[]>();
  if (error) throw new Error(error.code ?? "query failed");
  return data ?? [];
}

async function nameOf(admin: Admin, id: unknown): Promise<string> {
  if (typeof id !== "string") return "Someone";
  const { data } = await admin.from("profiles").select("display_name").eq("id", id).maybeSingle<{ display_name: string }>();
  return data?.display_name ?? "Someone";
}

async function titleOf(admin: Admin, id: unknown): Promise<string | null> {
  if (typeof id !== "string") return null;
  const { data } = await admin.from("posts").select("title").eq("id", id).eq("status", "published").maybeSingle<{ title: string }>();
  return data?.title ?? null;
}

async function pushRows(admin: Admin, rows: Row[]) {
  for (const row of rows) {
    const payload = pushForBell(row, {
      actorName: await nameOf(admin, row.payload.actor_id), postTitle: await titleOf(admin, row.payload.post_id),
    });
    if (payload) await sendPush(admin, [row.user_id], payload);
  }
}

async function run(label: string, work: (admin: Admin) => Promise<Row[]>) {
  if (!vapidFromEnv()) return;
  try {
    const admin = createAdminClient();
    await pushRows(admin, await work(admin));
  } catch (err) {
    console.error("bell push failed", { label, error: err instanceof Error ? err.message : "unknown" });
  }
}

/** A new item for sale: everyone whose saved search it starts a new alert line for. */
export const pushNewPostAlerts = (postId: string) =>
  run("alerts", (admin) => recentRows(admin, { types: ["search_alert"], key: "post_id", id: postId }));

/** A price edit: savers told about a new lowest price. */
export const pushPriceDrop = (postId: string) =>
  run("price", (admin) => recentRows(admin, { types: ["price_drop"], key: "post_id", id: postId }));

/** A like that started a new unread line (later likes only add to its count). */
export const pushLike = (postId: string, likerId: string) =>
  run("like", (admin) => recentRows(admin, { types: ["post_liked"], key: "post_id", id: postId, match: { actor_id: likerId, count: "1" } }));

/** A comment, unless the author already had a comment push for this post in the last 30 minutes. */
export const pushComment = (postId: string, commentId: string) =>
  run("comment", async (admin) => {
    const rows = await recentRows(admin, { types: ["post_commented"], key: "post_id", id: postId, match: { comment_id: commentId } });
    const keep: Row[] = [];
    for (const row of rows) {
      const { count } = await admin.from("notifications").select("id", { count: "exact", head: true })
        .eq("user_id", row.user_id).eq("type", "post_commented").eq("payload->>post_id", postId).neq("id", row.id)
        .gte("created_at", new Date(new Date(row.created_at).getTime() - COMMENT_GAP_MS).toISOString());
      if (!count) keep.push(row);
    }
    return keep;
  });

/** A review: the other person is told (blind until both are in). */
export const pushReview = (handoverId: string, reviewerId: string) =>
  run("review", (admin) => recentRows(admin, {
    types: ["review_waiting", "reviews_revealed"], key: "handover_id", id: handoverId, match: { actor_id: reviewerId },
  }));
