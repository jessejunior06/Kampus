import { describe, expect, test } from "vitest";
import { REJECT_REASONS, parseReview, reviewErrorMessage } from "./review";
import { ADMIN_GENERIC_ERROR } from "@/lib/admin/actions";

describe("parseReview", () => {
  test("approve needs nothing else", () => {
    expect(parseReview({ decision: "approve" })).toEqual({ ok: true, decision: "approve", notes: null });
  });

  test("reject turns the reason into the sentence the student sees", () => {
    expect(parseReview({ decision: "reject", reason: "unreadable" }))
      .toEqual({ ok: true, decision: "reject", notes: REJECT_REASONS.unreadable });
  });

  test("an extra note is added after the reason", () => {
    const parsed = parseReview({ decision: "reject", reason: "name_mismatch", notes: "  Use the name on your ID. " });
    expect(parsed).toEqual({ ok: true, decision: "reject", notes: `${REJECT_REASONS.name_mismatch} Use the name on your ID.` });
  });

  test("reject without a known reason is refused", () => {
    expect(parseReview({ decision: "reject" })).toEqual({ ok: false, error: "Pick a reason for the rejection." });
    expect(parseReview({ decision: "reject", reason: "vibes" })).toEqual({ ok: false, error: "Pick a reason for the rejection." });
  });

  test("bad payloads and long notes are refused", () => {
    expect(parseReview(null)).toEqual({ ok: false, error: "Invalid request." });
    expect(parseReview({ decision: "maybe" })).toEqual({ ok: false, error: "Invalid request." });
    expect(parseReview({ decision: "reject", reason: "unreadable", notes: "x".repeat(501) }))
      .toEqual({ ok: false, error: "Keep the note under 500 characters." });
  });
});

describe("reviewErrorMessage", () => {
  test("maps database errors to admin copy", () => {
    expect(reviewErrorMessage("already reviewed")).toBe("Someone already reviewed this one.");
    expect(reviewErrorMessage("account isn't active")).toBe("That account is suspended or banned. Sort it out in Reports first.");
    expect(reviewErrorMessage("submission not found")).toBe("That submission doesn't exist.");
    expect(reviewErrorMessage("not an admin")).toBe("Only admins can do that.");
    expect(reviewErrorMessage("connection reset")).toBe(ADMIN_GENERIC_ERROR);
  });
});
