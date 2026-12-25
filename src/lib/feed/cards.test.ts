import { describe, expect, test } from "vitest";
import { coverUrl, photoUrls, timeAgo, toCards, type FeedRow } from "./cards";

const NOW = new Date("2026-12-05T12:00:00Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe("timeAgo", () => {
  test.each([
    [30_000, "now"],
    [5 * MIN, "5m"],
    [59 * MIN, "59m"],
    [3 * HOUR, "3h"],
    [26 * HOUR, "1d"],
    [6 * DAY, "6d"],
  ])("%i ms ago → %s", (ms, expected) => {
    expect(timeAgo(ago(ms), NOW)).toBe(expected);
  });

  test("a week or more shows the date", () => {
    expect(timeAgo("2026-11-20T09:00:00Z", NOW)).toBe("20 Nov");
  });

  test("a clock slightly ahead never shows a negative age", () => {
    expect(timeAgo(ago(-5000), NOW)).toBe("now");
  });
});

describe("coverUrl", () => {
  const base = "https://abc.supabase.co";

  test("builds the public URL for the first post-media photo", () => {
    const media = [{ bucket: "post-media", path: "u/p/0.jpg" }, { bucket: "post-media", path: "u/p/1.jpg" }];
    expect(coverUrl(base, media)).toBe("https://abc.supabase.co/storage/v1/object/public/post-media/u/p/0.jpg");
  });

  test("never builds a URL for a private bucket or malformed media", () => {
    expect(coverUrl(base, [{ bucket: "pending-review", path: "u/p/0.jpg" }])).toBeUndefined();
    expect(coverUrl(base, [])).toBeUndefined();
    expect(coverUrl(base, null)).toBeUndefined();
    expect(coverUrl(base, [{ path: 3 }])).toBeUndefined();
  });

  test("photoUrls returns every public photo, in order", () => {
    const media = [
      { bucket: "post-media", path: "u/p/0.jpg" },
      { bucket: "pending-review", path: "u/p/1.jpg" },
      { bucket: "post-media", path: "u/p/2.jpg" },
    ];
    expect(photoUrls(base, media)).toEqual([
      "https://abc.supabase.co/storage/v1/object/public/post-media/u/p/0.jpg",
      "https://abc.supabase.co/storage/v1/object/public/post-media/u/p/2.jpg",
    ]);
    expect(photoUrls(base, "nonsense")).toEqual([]);
  });

  test("encodes path segments", () => {
    expect(coverUrl(base, [{ bucket: "post-media", path: "u/p/a b.jpg" }])).toMatch(/a%20b\.jpg$/);
  });
});

describe("toCards", () => {
  const row = (id: string, extra: Partial<FeedRow> = {}): FeedRow => ({
    id,
    title: `Post ${id}`,
    price_ghs: "25.50",
    category: "Food",
    created_at: ago(2 * HOUR),
    media: [],
    campus: { name: "KNUST" },
    author_id: "seller",
    author: { display_name: "Ama" },
    ...extra,
  });

  test("carries every public photo for the swipeable card, cover first", () => {
    const [card] = toCards({
      order: [{ id: "a", like_count: 0 }],
      rows: [row("a", { media: [
        { bucket: "post-media", path: "u/a/0.jpg" },
        { bucket: "pending-review", path: "u/a/1.jpg" },
        { bucket: "post-media", path: "u/a/2.jpg" },
      ] })],
      liked: new Set(), saved: new Set(), supabaseUrl: "https://abc.supabase.co", viewerId: "me", now: NOW,
    });
    expect(card.photos).toHaveLength(2);
    expect(card.photos?.[1]).toMatch(/u\/a\/2\.jpg$/);
    expect(card.imageUrl).toBe(card.photos?.[0]);
  });

  test("carries the description for noticeboard cards; none when empty", () => {
    const [withBody, without] = toCards({
      order: [{ id: "a", like_count: 0 }, { id: "b", like_count: 0 }],
      rows: [row("a", { body: "Blue lanyard, KNUST ID. Lost near the library." }), row("b", { body: "  " })],
      liked: new Set(), saved: new Set(), supabaseUrl: "https://abc.supabase.co", viewerId: "me", now: NOW,
    });
    expect(withBody.body).toBe("Blue lanyard, KNUST ID. Lost near the library.");
    expect(without.body).toBeUndefined();
  });

  test("marks the viewer's own posts", () => {
    const cards = toCards({
      order: [{ id: "a", like_count: 0 }, { id: "b", like_count: 0 }],
      rows: [row("a", { author_id: "me" }), row("b")],
      liked: new Set(),
      saved: new Set(),
      supabaseUrl: "https://abc.supabase.co",
      viewerId: "me",
      now: NOW,
    });
    expect(cards.map((c) => c.mine)).toEqual([true, false]);
  });

  test("keeps the order the feed function chose, not the order rows came back", () => {
    const cards = toCards({
      order: [{ id: "b", like_count: 4 }, { id: "a", like_count: 0 }],
      rows: [row("a"), row("b")],
      liked: new Set(["b"]),
      saved: new Set(["a"]),
      supabaseUrl: "https://abc.supabase.co",
      viewerId: "viewer",
      now: NOW,
    });
    expect(cards.map((c) => c.id)).toEqual(["b", "a"]);
    expect(cards[0]).toMatchObject({ likes: 4, liked: true, saved: false, priceGhs: 25.5, postedAgo: "2h", campus: "KNUST", sellerName: "Ama" });
    expect(cards[1]).toMatchObject({ likes: 0, liked: false, saved: true });
  });

  test("drops ids whose row didn't load and handles missing price, campus and author", () => {
    const cards = toCards({
      order: [{ id: "gone", like_count: 1 }, { id: "a", like_count: 0 }],
      rows: [row("a", { price_ghs: null, campus: null, author: null })],
      liked: new Set(),
      saved: new Set(),
      supabaseUrl: "https://abc.supabase.co",
      viewerId: "viewer",
      now: NOW,
    });
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ priceGhs: null, campus: "Any campus", sellerName: "SlydThru seller" });
  });
});
