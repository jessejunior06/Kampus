// Pushes that mirror a bell notification the database just wrote (decided by the
// user, 2026-12-21): alerts, price drops, likes, comments, reviews. The bell row
// already respects blocks, closed accounts and each type's limits, so a push is
// only ever sent for a row that exists.
// SECURITY: never message or comment text (push goes through Apple's and Google's servers).
import { isUuid } from "@/lib/posts/input";
import type { PushPayload } from "./copy";

export const BELL_PUSH_TYPES = [
  "search_alert", "price_drop", "post_liked", "post_commented", "review_waiting", "reviews_revealed",
] as const;
export type BellPushType = (typeof BELL_PUSH_TYPES)[number];

export type BellRow = { type: string; payload: Record<string, unknown> };
type Context = { actorName: string; postTitle: string | null };

const TITLE_MAX = 65;
const BODY_MAX = 80;
const NAME_MAX = 30;

const cut = (text: string, max: number) => (text.length <= max ? text : `${text.slice(0, max - 1)}…`);
const ghs = (n: number) => `GH₵ ${n.toLocaleString("en-GH")}`;
const idOf = (v: unknown): string | null => (typeof v === "string" && isUuid(v) ? v : null);

function postPush(row: BellRow, ctx: Context): PushPayload | null {
  const postId = idOf(row.payload.post_id);
  if (!postId || !ctx.postTitle) return null;
  const name = cut(ctx.actorName, NAME_MAX);
  const url = `/posts/${postId}`;
  const title = cut(ctx.postTitle, BODY_MAX);
  switch (row.type) {
    case "search_alert": {
      const alertId = idOf(row.payload.alert_id);
      const label = typeof row.payload.label === "string" ? row.payload.label : "a saved search";
      return { title: cut(`New in ${label}`, TITLE_MAX), body: title, url, tag: alertId ? `alert-${alertId}` : `alert-${postId}` };
    }
    case "price_drop": {
      const was = Number(row.payload.old_price);
      const now = Number(row.payload.new_price);
      const body = Number.isFinite(was) && Number.isFinite(now)
        ? `${cut(ctx.postTitle, 40)}, now ${ghs(now)} (was ${ghs(was)}).`
        : title;
      return { title: "Price dropped", body: cut(body, BODY_MAX), url, tag: `price-${postId}` };
    }
    case "post_liked":
      return { title: cut(`${name} liked your post`, TITLE_MAX), body: title, url, tag: `likes-${postId}` };
    case "post_commented":
      return { title: cut(`${name} commented on your post`, TITLE_MAX), body: title, url, tag: `comments-${postId}` };
    default:
      return null;
  }
}

function reviewPush(row: BellRow, ctx: Context): PushPayload | null {
  const handoverId = idOf(row.payload.handover_id);
  if (!handoverId) return null;
  const name = cut(ctx.actorName, NAME_MAX);
  const base = { url: `/handover/${handoverId}`, tag: `review-${handoverId}` };
  return row.type === "review_waiting"
    ? { ...base, title: cut(`${name} reviewed your handover`, TITLE_MAX), body: "Write yours to see theirs." }
    : { ...base, title: cut(`${name} reviewed you too`, TITLE_MAX), body: "See both reviews." };
}

/** The push for one bell row, or null when it shouldn't buzz (unknown type, bad id, post gone). */
export function pushForBell(row: BellRow, ctx: Context): PushPayload | null {
  if (row.type === "review_waiting" || row.type === "reviews_revealed") return reviewPush(row, ctx);
  return postPush(row, ctx);
}
