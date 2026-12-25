/** §9: the optional "Why are you reaching out?" note. Also the mr_context_length constraint. */
export const NOTE_MAX = 200;
/** Approved 2026-12-05 (not in the spec). Also the messages_body_length constraint. */
export const MESSAGE_MAX = 1000;
/** How often an open chat checks for new messages (approved 2026-12-05). */
/** The open chat checks for messages, reactions, Seen and typing this often. */
export const POLL_MS = 3_000;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const HOUR = 3_600_000;

export const MESSAGE_GENERIC_ERROR = "Couldn't send that. Check your connection and try again.";
const LINK_ERROR = "New accounts can't share links or phone numbers for their first 24 hours.";
const REQUEST_LIMIT_ERROR = "You've sent 20 requests today. Try again tomorrow.";
const MESSAGE_LIMIT_ERROR = "You've sent 100 messages in the last hour. Try again later.";
const DUPLICATE_ERROR = "You've already sent a request about this post.";
const CLOSED_ERROR = "You can't message this person right now.";

type Failure = { ok: false; error: string };

export function parseNote(raw: unknown): { ok: true; note: string | null } | Failure {
  if (raw === undefined || raw === null) return { ok: true, note: null };
  if (typeof raw !== "string") return { ok: false, error: "That note isn't valid." };
  const note = raw.trim();
  if (note.length > NOTE_MAX) return { ok: false, error: `Notes are ${NOTE_MAX} characters or less.` };
  return { ok: true, note: note || null };
}

export function parseMessage(raw: unknown): { ok: true; body: string } | Failure {
  const body = typeof raw === "string" ? raw.trim() : "";
  if (!body) return { ok: false, error: "Write something first." };
  if (body.length > MESSAGE_MAX) return { ok: false, error: `Messages are ${MESSAGE_MAX} characters or less.` };
  return { ok: true, body };
}

/** Maps a database refusal (migration 8 guards, RLS, unique key) to SlydThru copy. */
export function messageErrorMessage(dbMessage: string): string {
  if (dbMessage.includes("links and phone numbers")) return LINK_ERROR;
  if (dbMessage.includes("request limit reached")) return REQUEST_LIMIT_ERROR;
  if (dbMessage.includes("message limit reached")) return MESSAGE_LIMIT_ERROR;
  if (dbMessage.includes("duplicate key")) return DUPLICATE_ERROR;
  if (dbMessage.includes("row-level security")) return CLOSED_ERROR;
  return MESSAGE_GENERIC_ERROR;
}

/** "You can send messages in Xh." while the new-account cooldown runs, else null. */
export function cooldownMessage(until: Date, now: Date): string | null {
  const left = until.getTime() - now.getTime();
  if (left <= 0) return null;
  return `You can send messages in ${Math.ceil(left / HOUR)}h.`;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Clock time for today's messages, date for older ones. Ghana runs on UTC. */
export function messageTime(createdAt: string, now: Date): string {
  const d = new Date(createdAt);
  if (d.toISOString().slice(0, 10) === now.toISOString().slice(0, 10)) {
    return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  }
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function memberSince(createdAt: string): string {
  const d = new Date(createdAt);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** §9: unread badge, capped at "9+". */
export function unreadLabel(count: number): string | null {
  if (count <= 0) return null;
  return count > 9 ? "9+" : String(count);
}

/**
 * The Chats tab badge: how many things wait on you — chats with unread
 * messages (each counted once), message requests not yet answered, and
 * people who added you and haven't been added back (migration 21).
 */
export function chatsBadge(unreadPerChat: readonly number[], pendingRequests: number, addedYou = 0): string | null {
  return unreadLabel(unreadPerChat.filter((n) => n > 0).length + pendingRequests + addedYou);
}

export const BUYING_BANNER = "Never pay before you see the item. Meet on campus. SlydThru can't refund money sent outside the app.";
export const FRIENDS_BANNER = "Chat between friends. If you buy or sell anything, see it before you pay. Use ⋯ to report or block.";

/**
 * §9 /chats/[id] banner. The buying warning, unless the two are friends (migration 21) and
 * the chat isn't about a post. A chat that started from a request keeps it even if its
 * post is gone, because the two may still be strangers.
 */
export function chatBanner(isFriends: boolean, aboutPost: boolean): string {
  return isFriends && !aboutPost ? FRIENDS_BANNER : BUYING_BANNER;
}
