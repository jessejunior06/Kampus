import { describe, expect, test } from "vitest";
import { toNotificationView, type NotificationRow } from "./view";

const NOW = new Date("2026-12-20T12:00:00Z");
const BASE = "https://abc.supabase.co";
const row = (over: Partial<NotificationRow>): NotificationRow => ({
  id: "n1", type: "post_commented", payload: { post_id: "p1", actor_id: "a1" },
  read_at: null, created_at: "2026-12-20T11:55:00Z",
  actor_name: "Ama", actor_username: "ama.k", actor_avatar: null, post_title: "Desk lamp", ...over,
});
const view = (over: Partial<NotificationRow>) => toNotificationView(row(over), BASE, NOW);

describe("toNotificationView", () => {
  test("likes: one person, then several", () => {
    expect(view({ type: "post_liked", payload: { post_id: "p1", actor_id: "a1", count: 1 } }))
      .toMatchObject({ text: "Ama liked Desk lamp.", href: "/posts/p1" });
    expect(view({ type: "post_liked", payload: { post_id: "p1", actor_id: "a1", count: 2 } })?.text)
      .toBe("Ama and 1 other liked Desk lamp.");
    expect(view({ type: "post_liked", payload: { post_id: "p1", actor_id: "a1", count: 4 } })?.text)
      .toBe("Ama and 3 others liked Desk lamp.");
  });

  test("comments, adds and friends", () => {
    expect(view({})).toMatchObject({ text: "Ama commented on Desk lamp.", href: "/posts/p1" });
    expect(view({ type: "added_you", payload: { actor_id: "a1" } })).toMatchObject({ text: "Ama (@ama.k) added you. Add them back to chat.", href: "/add" });
    expect(view({ type: "friends", payload: { actor_id: "a1" } })).toMatchObject({ text: "Ama added you back. You can chat now.", href: "/profile/a1" });
  });

  test("accepted requests open the chat", () => {
    expect(view({ type: "request_accepted", payload: { actor_id: "a1", post_id: "p1", conversation_id: "c1" } }))
      .toMatchObject({ text: "Ama accepted your request about Desk lamp.", href: "/chats/c1" });
    expect(view({ type: "request_accepted", payload: { actor_id: "a1", conversation_id: null }, post_title: null }))
      .toMatchObject({ text: "Ama accepted your request.", href: "/chats" });
  });

  test("handovers", () => {
    expect(view({ type: "handover_confirmed", payload: { actor_id: "a1", post_id: "p1", handover_id: "h1" } }))
      .toMatchObject({ text: "Ama confirmed your handover for Desk lamp. Leave a review.", href: "/handover/h1" });
    expect(view({ type: "handover_confirmed", payload: { actor_id: "a1", post_id: "p1" } }))
      .toMatchObject({ href: "/posts/p1" });
  });

  test("saved-search alerts and price drops link to the post", () => {
    expect(view({ type: "search_alert", payload: { actor_id: "a1", post_id: "p1", label: "Printing at KNUST", count: 1 } }))
      .toMatchObject({ text: "New in Printing at KNUST: Desk lamp.", href: "/posts/p1" });
    expect(view({ type: "search_alert", payload: { actor_id: "a1", post_id: "p1", label: "Printing at KNUST", count: 3 } }))
      .toMatchObject({ text: "3 new in Printing at KNUST. Latest: Desk lamp." });
    expect(view({ type: "price_drop", payload: { actor_id: "a1", post_id: "p1", old_price: 120, new_price: 100 } }))
      .toMatchObject({ text: "Price dropped: Desk lamp, now GH₵ 100 (was GH₵ 120).", href: "/posts/p1" });
    expect(view({ type: "price_drop", payload: { actor_id: "a1", post_id: "p1", old_price: "x" } }))
      .toMatchObject({ text: "Price dropped: Desk lamp." });
  });

  test("reviews link to the receipt", () => {
    expect(view({ type: "review_waiting", payload: { actor_id: "a1", handover_id: "h1" } }))
      .toMatchObject({ text: "Ama reviewed your handover. Write yours to see theirs.", href: "/handover/h1" });
    expect(view({ type: "reviews_revealed", payload: { actor_id: "a1", handover_id: "h1" } }))
      .toMatchObject({ text: "Ama reviewed you too. See both reviews.", href: "/handover/h1" });
    expect(view({ type: "reviews_revealed", payload: { actor_id: "a1", handover_id: "../x" } }))
      .toMatchObject({ href: "/notifications" });
  });

  test("a post that's gone reads as 'your post'", () => {
    expect(view({ post_title: null })?.text).toBe("Ama commented on your post.");
  });

  test("system notices have no person", () => {
    const system = { actor_name: null, actor_username: null, payload: {} };
    expect(view({ ...system, type: "verification_approved" })).toMatchObject({ text: "You're a confirmed seller. You can post now.", href: "/create", actorName: null });
    expect(view({ ...system, type: "verification_rejected" })).toMatchObject({ href: "/verify" });
    expect(view({ ...system, type: "moderation_warning" })).toMatchObject({ href: "/terms" });
    expect(view({ ...system, type: "reverify_due" })).toMatchObject({ href: "/verify" });
    expect(view({ ...system, type: "messages_expiring", payload: { conversation_id: "c9" } })).toMatchObject({ href: "/chats/c9" });
  });

  test("unknown types and missing people are skipped", () => {
    expect(view({ type: "something_new" })).toBeNull();
    expect(view({ type: "constructor" })).toBeNull();
    expect(view({ type: "post_commented", actor_name: null })).toBeNull();
  });

  test("time, unread and photo", () => {
    const v = view({ actor_avatar: "a1/x/0.jpg" });
    expect(v).toMatchObject({ time: "5m", unread: true });
    expect(v?.avatarUrl).toBe(`${BASE}/storage/v1/object/public/avatars/a1/x/0.jpg`);
    expect(view({ read_at: "2026-12-20T11:58:00Z" })?.unread).toBe(false);
  });

  test("ids from the payload are only used when they look like ids", () => {
    expect(view({ payload: { post_id: "../admin", actor_id: "a1" } })?.href).toBe("/notifications");
  });
});
