/** §9 home feed modes, in SegmentedControl order. */
export const FEED_MODES = ["fresh", "friends", "popular", "near"] as const;
export type FeedMode = (typeof FEED_MODES)[number];

export const MODE_LABELS: Record<FeedMode, string> = { fresh: "Fresh", friends: "Friends", popular: "Popular", near: "Near me" };

/** §9: 20 per page. */
export const PAGE_SIZE = 20;
/** Deep enough for any real scroll; stops absurd offsets reaching the database. */
const MAX_OFFSET = 100_000;

export type FeedQuery = { mode: FeedMode; offset: number };

const isMode = (value: string): value is FeedMode => (FEED_MODES as readonly string[]).includes(value);

/** Validates `?mode=&offset=`. Null means a bad request. */
export function parseFeedQuery(params: URLSearchParams): FeedQuery | null {
  const mode = params.get("mode") ?? "fresh";
  const rawOffset = params.get("offset") ?? "0";
  if (!isMode(mode) || !/^\d+$/.test(rawOffset)) return null;
  const offset = Number(rawOffset);
  return offset <= MAX_OFFSET ? { mode, offset } : null;
}
