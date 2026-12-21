import { describe, expect, test } from "vitest";
import { canReview, parseReview, ratingLabel, reviewErrorMessage, revealDate, stars } from "./input";

describe("parseReview", () => {
  test("a rating from 1 to 5 and an optional line, trimmed", () => {
    expect(parseReview({ rating: 5, body: "  On time, as described.  " })).toEqual({ ok: true, rating: 5, body: "On time, as described." });
    expect(parseReview({ rating: 3, body: "   " })).toEqual({ ok: true, rating: 3, body: null });
    expect(parseReview({ rating: 1 })).toEqual({ ok: true, rating: 1, body: null });
  });
  test("refuses anything else", () => {
    for (const bad of [null, {}, { rating: 0 }, { rating: 6 }, { rating: 4.5 }, { rating: "5" }, { rating: 5, body: 7 }]) {
      expect(parseReview(bad).ok).toBe(false);
    }
    expect(parseReview({ rating: 5, body: "x".repeat(141) })).toEqual({ ok: false, error: "Keep it to 140 characters." });
  });
});

describe("canReview", () => {
  const now = new Date("2026-12-21T12:00:00Z");
  test("only for a confirmed handover, within 14 days", () => {
    expect(canReview(null, now)).toBe(false);
    expect(canReview("2026-12-08T12:00:01Z", now)).toBe(true);
    expect(canReview("2026-12-07T11:59:59Z", now)).toBe(false);
  });
  test("revealDate is 14 days after the handover", () => {
    expect(revealDate("2026-12-07T09:30:00Z")).toBe("21 Dec");
  });
});

describe("labels", () => {
  test("stars", () => {
    expect(stars(4)).toBe("★★★★☆");
    expect(stars(1)).toBe("★☆☆☆☆");
  });
  test("an average only from 3 reviewers", () => {
    expect(ratingLabel(0, null)).toBeNull();
    expect(ratingLabel(1, 5)).toBe("1 review");
    expect(ratingLabel(2, 4.5)).toBe("2 reviews");
    expect(ratingLabel(3, 4.67)).toBe("4.7 · 3 reviews");
    expect(ratingLabel(12, 5)).toBe("5.0 · 12 reviews");
  });
});

describe("reviewErrorMessage", () => {
  test("turns database errors into plain words", () => {
    expect(reviewErrorMessage("already reviewed")).toBe("You've already reviewed this handover.");
    expect(reviewErrorMessage("review window closed")).toBe("Reviews close 14 days after the handover.");
    expect(reviewErrorMessage("no links or phone numbers in reviews")).toBe("Reviews can't have links or phone numbers.");
    expect(reviewErrorMessage("handover not confirmed")).toBe("You can review once the seller has scanned the code.");
    expect(reviewErrorMessage("handover not found")).toBe("You can't review this handover.");
    expect(reviewErrorMessage("something else")).toBeNull();
  });
});
