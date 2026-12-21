// Chat basics (migration 29): reactions, "Seen" and "typing…". Shared by server and browser.
import { messageTime } from "./input";

/** The fixed six (a database check too). Emoji are user content here, never UI copy (§8). */
export const REACTIONS = ["👍", "❤️", "😂", "😮", "🙏", "✅"] as const;
export type Reaction = (typeof REACTIONS)[number];
export type ReactionView = { emoji: Reaction; mine: boolean };
export type ReactionRow = { message_id: string; user_id: string; emoji: string };

export const isReaction = (value: unknown): value is Reaction =>
  typeof value === "string" && (REACTIONS as readonly string[]).includes(value);

/** Rows (oldest first) grouped by message id. */
export function groupReactions(rows: ReactionRow[], viewerId: string): Record<string, ReactionView[]> {
  const out: Record<string, ReactionView[]> = {};
  for (const row of rows) {
    if (!isReaction(row.emoji)) continue;
    const view: ReactionView = { emoji: row.emoji, mine: row.user_id === viewerId };
    out[row.message_id] = [...(out[row.message_id] ?? []), view];
  }
  return out;
}

/** "Seen 14:32" under your newest message, once the other person has read past it. */
export function seenLabel(seenAt: string | null, lastMineAt: string | null, now: Date): string | null {
  if (!seenAt || !lastMineAt) return null;
  if (new Date(seenAt).getTime() < new Date(lastMineAt).getTime()) return null;
  return `Seen ${messageTime(seenAt, now)}`;
}

export const typingLabel = (name: string) => `${name} is typing…`;

/** How long "typing…" lasts after the last keystroke signal, and how often a typist sends one. */
export const TYPING_TTL_MS = 6_000;
export const TYPING_SEND_MS = 3_000;
