// Notification rows (migration 25) to the lines on /notifications.
import { timeAgo } from "@/lib/feed/cards";
import { avatarUrl } from "@/lib/profile/avatar";

/** A notification_list() row. */
export type NotificationRow = {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
  actor_name: string | null;
  actor_username: string | null;
  actor_avatar: string | null;
  post_title: string | null;
};

export type NotificationView = {
  id: string;
  text: string;
  href: string;
  time: string;
  unread: boolean;
  /** Null for system notices: those show the SlydThru mark, not a person. */
  actorName: string | null;
  avatarUrl?: string;
};

type Line = { text: string; href: string };
const SAFE_ID = /^[0-9a-zA-Z-]{1,64}$/;

/** A payload id, only if it looks like one: it ends up in a link. */
function id(payload: Record<string, unknown>, key: string): string | null {
  const value = payload[key];
  return typeof value === "string" && SAFE_ID.test(value) ? value : null;
}

const SYSTEM: Record<string, (payload: Record<string, unknown>) => Line> = {
  verification_approved: () => ({ text: "You're a confirmed seller. You can post now.", href: "/create" }),
  verification_rejected: () => ({ text: "We couldn't confirm your student ID. See why and try again.", href: "/verify" }),
  moderation_warning: () => ({ text: "A moderator warned you about something you posted. Read the community rules.", href: "/terms" }),
  reverify_due: () => ({ text: "It's been a year. Confirm you're still a student.", href: "/verify" }),
  messages_expiring: (p) => {
    const conv = id(p, "conversation_id");
    return { text: "Messages older than 90 days in one of your chats will be deleted this week.", href: conv ? `/chats/${conv}` : "/chats" };
  },
};

/** The handover receipt, where reviews are written and shown (migration 28). */
function receiptHref(payload: Record<string, unknown>, fallback: string): string {
  const handover = id(payload, "handover_id");
  return handover ? `/handover/${handover}` : fallback;
}

function personLine(row: NotificationRow, name: string): Line | null {
  const p = row.payload;
  const post = row.post_title ?? "your post";
  const postId = id(p, "post_id");
  const postHref = postId ? `/posts/${postId}` : "/notifications";
  switch (row.type) {
    case "post_liked": {
      const others = Math.max(0, Number(p.count ?? 1) - 1);
      const who = others === 0 ? name : `${name} and ${others} ${others === 1 ? "other" : "others"}`;
      return { text: `${who} liked ${post}.`, href: postHref };
    }
    case "post_commented":
      return { text: `${name} commented on ${post}.`, href: postHref };
    case "added_you": {
      const handle = row.actor_username ? ` (@${row.actor_username})` : "";
      return { text: `${name}${handle} added you. Add them back to chat.`, href: "/add" };
    }
    case "friends": {
      const actor = id(p, "actor_id");
      return { text: `${name} added you back. You can chat now.`, href: actor ? `/profile/${actor}` : "/chats" };
    }
    case "request_accepted": {
      const conv = id(p, "conversation_id");
      const about = row.post_title ? ` about ${row.post_title}` : "";
      return { text: `${name} accepted your request${about}.`, href: conv ? `/chats/${conv}` : "/chats" };
    }
    case "handover_confirmed":
      return { text: `${name} confirmed your handover for ${post}. Leave a review.`, href: receiptHref(p, postHref) };
    case "search_alert": {
      const count = Math.max(1, Number(p.count ?? 1));
      const label = typeof p.label === "string" ? p.label : "a saved search";
      const text = count === 1 ? `New in ${label}: ${post}.` : `${count} new in ${label}. Latest: ${post}.`;
      return { text, href: postHref };
    }
    case "price_drop": {
      const was = Number(p.old_price);
      const now = Number(p.new_price);
      if (!Number.isFinite(was) || !Number.isFinite(now)) return { text: `Price dropped: ${post}.`, href: postHref };
      return { text: `Price dropped: ${post}, now GH₵ ${now.toLocaleString("en-GH")} (was GH₵ ${was.toLocaleString("en-GH")}).`, href: postHref };
    }
    case "review_waiting":
      return { text: `${name} reviewed your handover. Write yours to see theirs.`, href: receiptHref(p, "/notifications") };
    case "reviews_revealed":
      return { text: `${name} reviewed you too. See both reviews.`, href: receiptHref(p, "/notifications") };
    default:
      return null;
  }
}

/** Null for types this app doesn't know, or a person's notice whose person is gone. */
export function toNotificationView(row: NotificationRow, supabaseUrl: string, now: Date): NotificationView | null {
  // hasOwn: a type like "constructor" must not reach Object.prototype.
  const system = Object.hasOwn(SYSTEM, row.type) ? SYSTEM[row.type] : undefined;
  const line = system ? system(row.payload) : row.actor_name ? personLine(row, row.actor_name) : null;
  if (!line) return null;
  return {
    id: row.id,
    ...line,
    time: timeAgo(row.created_at, now),
    unread: row.read_at === null,
    actorName: system ? null : row.actor_name,
    avatarUrl: system ? undefined : avatarUrl(supabaseUrl, row.actor_avatar),
  };
}
