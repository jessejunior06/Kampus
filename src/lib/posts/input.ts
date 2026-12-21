// §9 /create field rules. Shared by the form (limits, categories) and the API.

export const CATEGORIES = ["Thrift", "Food", "Printing", "Hair", "Tech", "Services", "Other"] as const;
export type Category = (typeof CATEGORIES)[number];

export const TITLE_MAX = 80;
export const BODY_MAX = 500;
export const MIN_IMAGES = 1;
export const MAX_IMAGES = 4;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** §10: 3 posts per user per 24h (also enforced by the posts_limit trigger). */
export const POSTS_PER_DAY = 3;
const PRICE_MAX = 1_000_000;
const PRICE_PATTERN = /^\d+(\.\d{1,2})?$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Route params and ids from the client are checked before they reach a query. */
export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID_PATTERN.test(value);

export type PostFields = {
  title: string;
  body: string | null;
  priceGhs: number | null;
  category: Category;
  campusId: string;
};
export type ParsedPost = { ok: true; data: PostFields } | { ok: false; error: string };

function parsePrice(raw: string): number | null | undefined {
  const cleaned = raw.replace(/,/g, "").trim();
  if (cleaned === "") return null;
  if (!PRICE_PATTERN.test(cleaned)) return undefined;
  const value = Number(cleaned);
  return value <= PRICE_MAX ? value : undefined;
}

/** Validates the text fields of a new post. Returns a user-facing error. */
export function parsePostFields(raw: Record<string, string | undefined>): ParsedPost {
  const title = (raw.title ?? "").trim();
  const body = (raw.body ?? "").trim();
  const category = raw.category as Category;
  const campusId = raw.campusId ?? "";

  if (!title) return { ok: false, error: "Add a title." };
  if (title.length > TITLE_MAX) return { ok: false, error: `Keep the title under ${TITLE_MAX} characters.` };
  if (body.length > BODY_MAX) return { ok: false, error: `Keep the description under ${BODY_MAX} characters.` };
  const priceGhs = parsePrice(raw.price ?? "");
  if (priceGhs === undefined) return { ok: false, error: "Enter a price in cedis, like 120 or 45.50." };
  if (!CATEGORIES.includes(category)) return { ok: false, error: "Pick a category." };
  if (!UUID_PATTERN.test(campusId)) return { ok: false, error: "Pick a campus." };

  return { ok: true, data: { title, body: body || null, priceGhs, category, campusId } };
}

/**
 * offer = something for sale; wanted = a "Looking for" request (migration 27);
 * lost, found, notice = the campus noticeboard (migration 31).
 */
export const POST_KINDS = ["offer", "wanted", "lost", "found", "notice"] as const;
export type PostKind = (typeof POST_KINDS)[number];
export const isPostKind = (value: unknown): value is PostKind =>
  typeof value === "string" && (POST_KINDS as readonly string[]).includes(value);
/** Database values, read defensively: anything unexpected is an item for sale. */
export const toPostKind = (value: unknown): PostKind => (isPostKind(value) ? value : "offer");

export const BOARD_KINDS = ["lost", "found", "notice"] as const;
export type BoardKind = (typeof BOARD_KINDS)[number];
export const isBoardKind = (value: unknown): value is BoardKind =>
  typeof value === "string" && (BOARD_KINDS as readonly string[]).includes(value);
/** The 3-a-day limit counts the three board kinds together (matches enforce_post_limit). */
export const kindsCountedWith = (kind: PostKind): readonly PostKind[] => (isBoardKind(kind) ? BOARD_KINDS : [kind]);

/** "Looking for" requests: photos are optional, 2 at most. */
export const WANTED_MAX_IMAGES = 2;

/** Returns an error for too few or too many photos, else null. */
export function checkImageCount(count: number, kind: PostKind = "offer"): string | null {
  if (kind === "wanted") {
    return count > WANTED_MAX_IMAGES ? `Up to ${WANTED_MAX_IMAGES} photos per request.` : null;
  }
  if (isBoardKind(kind)) return count > WANTED_MAX_IMAGES ? `Up to ${WANTED_MAX_IMAGES} photos per notice.` : null;
  if (count < MIN_IMAGES) return "Add at least one photo.";
  if (count > MAX_IMAGES) return `Up to ${MAX_IMAGES} photos per post.`;
  return null;
}
