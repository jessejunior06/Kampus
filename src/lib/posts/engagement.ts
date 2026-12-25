import { timeAgo } from "@/lib/feed/cards";

/** Approved 2026-12-05 (not in the spec). Also enforced by the comments_body_length constraint. */
export const COMMENT_MAX = 300;

const EMPTY_ERROR = "Write something first.";
const TOO_LONG_ERROR = `Comments are ${COMMENT_MAX} characters or less.`;
const LINK_ERROR =
  "New accounts can't share links or phone numbers for their first 24 hours. Message the seller instead.";
const LIMIT_ERROR = "You've commented 30 times in the last hour. Try again later.";
const CLOSED_ERROR = "You can't comment on this post.";
export const COMMENT_GENERIC_ERROR = "Couldn't post that. Check your connection and try again.";

export type ParsedComment = { ok: true; body: string } | { ok: false; error: string };

export function parseComment(raw: unknown): ParsedComment {
  const body = typeof raw === "string" ? raw.trim() : "";
  if (!body) return { ok: false, error: EMPTY_ERROR };
  if (body.length > COMMENT_MAX) return { ok: false, error: TOO_LONG_ERROR };
  return { ok: true, body };
}

/** Maps a database refusal (migration 7 guard, RLS) to SlydThru copy. */
export function commentErrorMessage(dbMessage: string): string {
  if (dbMessage.includes("links and phone numbers")) return LINK_ERROR;
  if (dbMessage.includes("comment limit reached")) return LIMIT_ERROR;
  if (dbMessage.includes("row-level security")) return CLOSED_ERROR;
  return COMMENT_GENERIC_ERROR;
}

export type CommentRow = {
  id: string;
  body: string;
  created_at: string;
  author_id: string;
  author: { display_name: string } | null;
};
export type CommentView = { id: string; body: string; authorName: string; postedAgo: string; mine: boolean };

export function toCommentView(row: CommentRow, viewerId: string, now: Date): CommentView {
  return {
    id: row.id,
    body: row.body,
    authorName: row.author?.display_name ?? "SlydThru student",
    postedAgo: timeAgo(row.created_at, now),
    mine: row.author_id === viewerId,
  };
}

export type LikeState = { liked: boolean; likes: number };

/** The optimistic result of tapping the like button. */
export function toggleLike({ liked, likes }: LikeState): LikeState {
  return liked ? { liked: false, likes: Math.max(0, likes - 1) } : { liked: true, likes: likes + 1 };
}
