// Where you stand with another student (CLAUDE.md §5 Part 2, migration 21). Pure helpers.

export type Connection = { iAdded: boolean; theyAdded: boolean; conversationId: string | null };
export type ConnectionKind = "none" | "added" | "added_you" | "friends";

export const NO_CONNECTION: Connection = { iAdded: false, theyAdded: false, conversationId: null };

export function connectionKind(c: Connection): ConnectionKind {
  if (c.iAdded && c.theyAdded) return "friends";
  if (c.iAdded) return "added";
  if (c.theyAdded) return "added_you";
  return "none";
}

/** What the main button says. */
export function addLabel(kind: ConnectionKind): string {
  return { none: "Add", added: "Added", added_you: "Add back", friends: "Friends" }[kind];
}

/** The line under the buttons. §8 voice: specific, brief, no cheer. */
export function connectionNote(kind: ConnectionKind, name: string): string | null {
  switch (kind) {
    case "added": return `When ${name} adds you back, you can chat without a request.`;
    case "added_you": return `${name} added you. Add them back to chat without a request.`;
    default: return null;
  }
}

/** The confirm line before removing an add. */
export function removeQuestion(kind: ConnectionKind, name: string): string {
  return kind === "friends"
    ? `Remove ${name}? Your chat stays. They aren't told.`
    : `Remove your add? ${name} isn't told.`;
}

/** One row in a list on Add friends. `detail` follows the @username: a campus or a reason. */
export type ListPerson = { id: string; username: string | null; displayName: string; detail: string | null; avatarUrl?: string };

/** Why someone is suggested: 3+ mutual friends says so, otherwise their campus. */
export function suggestionDetail(mutuals: number, campus: string | null): string | null {
  if (mutuals >= 3) return `${mutuals} mutual friends`;
  return campus;
}
