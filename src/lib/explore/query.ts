import { CATEGORIES, isUuid, type Category } from "@/lib/posts/input";

/** 24 fills both the 2-column (mobile) and 3-column (desktop) grid evenly. */
export const EXPLORE_PAGE_SIZE = 24;
export const QUERY_MAX = 60;
/** Deep enough for any real scroll; stops absurd offsets reaching the database. */
const MAX_OFFSET = 10_000;

export type ExploreQuery = { q: string; category: Category | null; campus: string | null; offset: number };
type Filters = Partial<Pick<ExploreQuery, "q" | "category" | "campus">>;

const isCategory = (v: string | null): v is Category => v !== null && (CATEGORIES as readonly string[]).includes(v);

/**
 * Reads `?q=&category=&campus=&offset=`. Lenient: anything unknown is dropped,
 * so an old or hand-edited link still opens /explore instead of an error.
 */
export function parseExploreQuery(params: URLSearchParams): ExploreQuery {
  const q = (params.get("q") ?? "").replace(/\s+/g, " ").trim().slice(0, QUERY_MAX);
  const category = params.get("category");
  const campus = params.get("campus");
  const rawOffset = params.get("offset") ?? "0";
  const offset = /^\d+$/.test(rawOffset) && Number(rawOffset) <= MAX_OFFSET ? Number(rawOffset) : 0;
  return { q, category: isCategory(category) ? category : null, campus: isUuid(campus) ? campus : null, offset };
}

/** A link to /explore with some filters changed (null clears one). Always the first page. */
export function exploreHref(current: ExploreQuery, change: Filters): string {
  const next = { ...current, ...change };
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.category) params.set("category", next.category);
  if (next.campus) params.set("campus", next.campus);
  const qs = params.toString();
  return qs ? `/explore?${qs}` : "/explore";
}

/** §8 voice: specific, brief, no cheer. Most specific filter wins. */
export function emptyMessage(query: ExploreQuery): string {
  if (query.q) return `No results for “${query.q}”. Try fewer words, or clear the filters.`;
  if (query.category) return `No ${query.category} posts yet.`;
  if (query.campus) return "Nothing on this campus yet.";
  return "No posts yet. Be the first to post.";
}

/** The API URL for the next page of the same results. */
export function exploreApiUrl(query: ExploreQuery, offset: number): string {
  const href = exploreHref(query, {});
  const params = new URLSearchParams(href.split("?")[1] ?? "");
  params.set("offset", String(offset));
  return `/api/explore?${params.toString()}`;
}
