// Tappable first lines for a message request (§9 /chats/new). §8 voice: plain, no
// exclamation marks or emoji. No links or numbers, so they pass the §10 first-day filter.

export const REQUEST_STARTERS = [
  "Is this still available?",
  "Can we meet on campus?",
  "Is the price negotiable?",
  "Can I see it before I pay?",
] as const;

/** Adds a starter to the note (or fills an empty one), never past the note limit. */
export function applyStarter(note: string, starter: string, max: number): string {
  const current = note.trim();
  if (current.includes(starter)) return note;
  const next = current ? `${current} ${starter}` : starter;
  return next.slice(0, max);
}
