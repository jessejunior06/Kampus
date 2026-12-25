import { describe, expect, test } from "vitest";
import { COMMENT_MAX, commentErrorMessage, parseComment, toCommentView, toggleLike } from "./engagement";

describe("toCommentView", () => {
  const now = new Date("2026-12-05T12:00:00Z");
  const row = { id: "c1", body: "Still available?", created_at: "2026-12-05T11:00:00Z", author_id: "u1", author: { display_name: "Ama" } };

  test("shapes a row and marks the viewer's own comments", () => {
    expect(toCommentView(row, "u1", now)).toEqual({ id: "c1", body: "Still available?", authorName: "Ama", postedAgo: "1h", mine: true });
    expect(toCommentView(row, "u2", now).mine).toBe(false);
  });

  test("a deleted author still gets a name", () => {
    expect(toCommentView({ ...row, author: null }, "u2", now).authorName).toBe("SlydThru student");
  });
});

describe("parseComment", () => {
  test("trims and accepts up to the limit", () => {
    expect(parseComment("  Still available?  ")).toEqual({ ok: true, body: "Still available?" });
    expect(parseComment("a".repeat(COMMENT_MAX))).toEqual({ ok: true, body: "a".repeat(COMMENT_MAX) });
  });

  test.each([undefined, null, 42, "", "    "])("rejects empty or non-text: %s", (raw) => {
    expect(parseComment(raw)).toEqual({ ok: false, error: "Write something first." });
  });

  test("rejects anything over 300 characters", () => {
    expect(parseComment("a".repeat(COMMENT_MAX + 1))).toEqual({ ok: false, error: "Comments are 300 characters or less." });
  });
});

describe("commentErrorMessage", () => {
  test("explains the new-account link block", () => {
    expect(commentErrorMessage("links and phone numbers are blocked for new accounts")).toMatch(/first 24 hours/);
  });

  test("explains the hourly limit", () => {
    expect(commentErrorMessage("comment limit reached (30 per hour)")).toBe("You've commented 30 times in the last hour. Try again later.");
  });

  test("a policy refusal means the post isn't open to this user", () => {
    expect(commentErrorMessage('new row violates row-level security policy for table "comments"')).toBe("You can't comment on this post.");
  });

  test("anything else gets the generic message", () => {
    expect(commentErrorMessage("connection reset")).toBe("Couldn't post that. Check your connection and try again.");
  });
});

describe("toggleLike", () => {
  test("liking adds one, unliking takes one away", () => {
    expect(toggleLike({ liked: false, likes: 3 })).toEqual({ liked: true, likes: 4 });
    expect(toggleLike({ liked: true, likes: 4 })).toEqual({ liked: false, likes: 3 });
  });

  test("never goes below zero", () => {
    expect(toggleLike({ liked: true, likes: 0 })).toEqual({ liked: false, likes: 0 });
  });
});
