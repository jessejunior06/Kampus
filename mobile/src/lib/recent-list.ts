// Pure list rules for Explore's recent searches (kept on the phone only, never sent).

export const MAX_RECENT = 5;

/** The newest search first, no repeats (ignoring case), at most five. Returns a new list. */
export function addRecent(list: readonly string[], search: string): string[] {
  const q = search.trim();
  if (!q) return [...list];
  const rest = list.filter((s) => s.toLowerCase() !== q.toLowerCase());
  return [q, ...rest].slice(0, MAX_RECENT);
}

/** Reads the stored list, keeping only strings; anything broken reads as empty. */
export function parseRecent(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter((s): s is string => typeof s === "string").slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}
