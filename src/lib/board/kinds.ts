// Campus noticeboard and lost and found (migration 31): wording that differs by post kind.
import { isBoardKind, type BoardKind, type PostKind } from "@/lib/posts/input";

export const BOARD_DAYS = 14;
export const BOARD_LIMIT = 30;

const KIND_LABELS: Record<BoardKind, string> = { lost: "Lost", found: "Found", notice: "Notice" };
export const boardKindLabel = (kind: BoardKind): string => KIND_LABELS[kind];

/** The button that sends a message request about the post. */
export function messageLabel(kind: PostKind): string {
  switch (kind) {
    case "wanted": return "I have this";
    case "lost": return "I found this";
    case "found": return "This is mine";
    case "notice": return "Message";
    default: return "Message seller";
  }
}

/** Why no one new can message about it. */
export function closedMessage(kind: PostKind): string {
  switch (kind) {
    case "wanted": return "They've already found one.";
    case "lost": return "It's been returned.";
    case "found": return "It's been returned to its owner.";
    case "notice": return "This notice is closed.";
    default: return "This has been sold.";
  }
}

export function backHref(kind: PostKind): string {
  if (kind === "wanted") return "/wanted";
  return isBoardKind(kind) ? "/board" : "/";
}

export function editLabel(kind: PostKind): string {
  if (kind === "wanted") return "Edit request";
  return isBoardKind(kind) ? "Edit notice" : "Edit post";
}

/** `?kind=` on /board: one of the three, or null for all. */
export const parseBoardFilter = (value: string | undefined | null): BoardKind | null => (isBoardKind(value) ? value : null);

const EMPTY_NAMES: Record<BoardKind, string> = { lost: "lost items", found: "found items", notice: "notices" };

export function boardEmptyMessage(kind: BoardKind | null, myCampus: boolean): string {
  if (!kind && !myCampus) return "Nothing on the board this fortnight. Lost something? Post it.";
  const what = kind ? EMPTY_NAMES[kind] : "posts";
  return `No ${what}${myCampus ? " at your campus" : ""} in the last ${BOARD_DAYS} days.`;
}

/** The form's words for each kind (/board/new). */
export const BOARD_FORM: Record<BoardKind, { title: string; note: string; done: string }> = {
  lost: {
    title: "What did you lose?",
    note: "Say what it looks like and where you last had it, like \"near the Main Library, Tuesday afternoon\".",
    done: "Posted. Anyone who finds it can message you.",
  },
  found: {
    title: "What did you find?",
    note: "Don't photograph ID cards, bank cards or phone screens. Write a first name only, and say where you'll hand it in.",
    done: "Posted. The owner can message you with \"This is mine\".",
  },
  notice: {
    title: "Title",
    note: "Events, hall news, study groups, club meetings. Selling goes on Sell, not here.",
    done: "Posted. It stays on the board for 14 days.",
  },
};
