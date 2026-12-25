import type { PostCardData } from "@/components/feed/PostCard";
import { avatarUrl } from "@/lib/profile/avatar";
import { toPostKind } from "@/lib/posts/input";
import { toSaleState } from "@/lib/posts/sale";

/** The bucket whose photos are public. Anything else (pending-review) never gets a URL. */
const PUBLIC_BUCKET = "post-media";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

export type FeedOrder = { id: string; like_count: number };

/** A posts row with its campus and author embedded, as the feed loader selects it. */
export type FeedRow = {
  id: string;
  title: string;
  /** The description: shown on noticeboard cards (migration 31). */
  body?: string | null;
  price_ghs: number | string | null;
  category: string;
  created_at: string;
  media: unknown;
  campus: { name: string } | null;
  author_id: string;
  /** Migration 24. */
  sale_state?: string | null;
  /** Migration 27. */
  kind?: string | null;
  author: { display_name: string; avatar_path?: string | null } | null;
};

/** Short, mono-friendly age: now, 5m, 3h, 2d, then "20 Nov". Ghana runs on UTC. */
export function timeAgo(createdAt: string, now: Date): string {
  const created = new Date(createdAt);
  const age = Math.max(0, now.getTime() - created.getTime());
  if (age < MIN) return "now";
  if (age < HOUR) return `${Math.floor(age / MIN)}m`;
  if (age < DAY) return `${Math.floor(age / HOUR)}h`;
  if (age < WEEK) return `${Math.floor(age / DAY)}d`;
  return `${created.getUTCDate()} ${MONTHS[created.getUTCMonth()]}`;
}

function isPublicPhoto(item: unknown): item is { bucket: string; path: string } {
  if (typeof item !== "object" || item === null) return false;
  const { bucket, path } = item as Record<string, unknown>;
  return bucket === PUBLIC_BUCKET && typeof path === "string" && path.length > 0;
}

function publicUrl(supabaseUrl: string, path: string): string {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${supabaseUrl}/storage/v1/object/public/${PUBLIC_BUCKET}/${encoded}`;
}

/** Public URL of the cover photo (the first one), or undefined. */
export function coverUrl(supabaseUrl: string, media: unknown): string | undefined {
  if (!Array.isArray(media) || !isPublicPhoto(media[0])) return undefined;
  return publicUrl(supabaseUrl, media[0].path);
}

/** Every public photo's URL, in order. Private-bucket entries are skipped. */
export function photoUrls(supabaseUrl: string, media: unknown): string[] {
  if (!Array.isArray(media)) return [];
  return media.filter(isPublicPhoto).map((item) => publicUrl(supabaseUrl, item.path));
}

export function toPrice(value: FeedRow["price_ghs"]): number | null {
  if (value === null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

type ToCardsInput = {
  order: FeedOrder[];
  rows: FeedRow[];
  liked: ReadonlySet<string>;
  saved: ReadonlySet<string>;
  supabaseUrl: string;
  viewerId: string;
  now: Date;
};

/** Builds cards in feed order. Ids whose row RLS no longer returns are dropped. */
export function toCards({ order, rows, liked, saved, supabaseUrl, viewerId, now }: ToCardsInput): PostCardData[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  return order.flatMap(({ id, like_count }) => {
    const row = byId.get(id);
    if (!row) return [];
    const photos = photoUrls(supabaseUrl, row.media);
    return [{
      id,
      title: row.title,
      priceGhs: toPrice(row.price_ghs),
      category: row.category,
      campus: row.campus?.name ?? "Any campus",
      sellerName: row.author?.display_name ?? "SlydThru seller",
      sellerAvatarUrl: avatarUrl(supabaseUrl, row.author?.avatar_path),
      authorId: row.author_id,
      imageUrl: photos[0],
      photos,
      postedAgo: timeAgo(row.created_at, now),
      likes: Number(like_count),
      liked: liked.has(id),
      saved: saved.has(id),
      mine: row.author_id === viewerId,
      saleState: toSaleState(row.sale_state),
      kind: toPostKind(row.kind),
      body: row.body?.trim() || undefined,
    }];
  });
}
