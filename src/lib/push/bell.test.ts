import { describe, expect, test } from "vitest";
import { pushForBell } from "./bell";

const POST = "3f1c2b9e-8d7a-4c6b-9e5f-1a2b3c4d5e6f";
const HANDOVER = "9a1c2b9e-8d7a-4c6b-9e5f-1a2b3c4d5e6f";
const ALERT = "7b1c2b9e-8d7a-4c6b-9e5f-1a2b3c4d5e6f";
const ctx = { actorName: "Ama", postTitle: "Desk lamp" };

describe("pushForBell", () => {
  test("saved-search alerts", () => {
    expect(pushForBell({ type: "search_alert", payload: { post_id: POST, alert_id: ALERT, label: "Printing at KNUST" } }, ctx))
      .toEqual({ title: "New in Printing at KNUST", body: "Desk lamp", url: `/posts/${POST}`, tag: `alert-${ALERT}` });
  });

  test("price drops", () => {
    expect(pushForBell({ type: "price_drop", payload: { post_id: POST, old_price: 120, new_price: 100 } }, ctx))
      .toEqual({ title: "Price dropped", body: "Desk lamp, now GH₵ 100 (was GH₵ 120).", url: `/posts/${POST}`, tag: `price-${POST}` });
  });

  test("likes and comments never carry the comment text", () => {
    expect(pushForBell({ type: "post_liked", payload: { post_id: POST, count: 1 } }, ctx))
      .toEqual({ title: "Ama liked your post", body: "Desk lamp", url: `/posts/${POST}`, tag: `likes-${POST}` });
    const comment = pushForBell({ type: "post_commented", payload: { post_id: POST, comment_id: "c1", body: "secret" } }, ctx);
    expect(comment).toEqual({ title: "Ama commented on your post", body: "Desk lamp", url: `/posts/${POST}`, tag: `comments-${POST}` });
    expect(JSON.stringify(comment)).not.toContain("secret");
  });

  test("reviews link to the receipt", () => {
    expect(pushForBell({ type: "review_waiting", payload: { handover_id: HANDOVER } }, ctx)).toEqual({
      title: "Ama reviewed your handover", body: "Write yours to see theirs.", url: `/handover/${HANDOVER}`, tag: `review-${HANDOVER}`,
    });
    expect(pushForBell({ type: "reviews_revealed", payload: { handover_id: HANDOVER } }, ctx)).toMatchObject({
      title: "Ama reviewed you too", body: "See both reviews.",
    });
  });

  test("long names and titles are cut; bad ids and other types send nothing", () => {
    const long = pushForBell({ type: "post_liked", payload: { post_id: POST } }, { actorName: "A".repeat(60), postTitle: "B".repeat(120) });
    expect(long!.title.length).toBeLessThanOrEqual(65);
    expect(long!.body.length).toBeLessThanOrEqual(80);
    expect(pushForBell({ type: "post_liked", payload: { post_id: "../admin" } }, ctx)).toBeNull();
    expect(pushForBell({ type: "warning", payload: {} }, ctx)).toBeNull();
    expect(pushForBell({ type: "post_liked", payload: { post_id: POST } }, { actorName: "Ama", postTitle: null })).toBeNull();
  });
});
