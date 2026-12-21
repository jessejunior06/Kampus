import { describe, expect, test } from "vitest";
import { groupReactions, isReaction, seenLabel, typingLabel, REACTIONS } from "./reactions";

describe("isReaction", () => {
  test("the six only", () => {
    expect(REACTIONS).toEqual(["👍", "❤️", "😂", "😮", "🙏", "✅"]);
    for (const r of REACTIONS) expect(isReaction(r)).toBe(true);
    for (const bad of ["🍆", "", "like", null, 1]) expect(isReaction(bad)).toBe(false);
  });
});

describe("groupReactions", () => {
  test("by message, marking yours, oldest first", () => {
    const rows = [
      { message_id: "m1", user_id: "me", emoji: "👍" },
      { message_id: "m1", user_id: "them", emoji: "❤️" },
      { message_id: "m2", user_id: "them", emoji: "😂" },
    ];
    expect(groupReactions(rows, "me")).toEqual({
      m1: [{ emoji: "👍", mine: true }, { emoji: "❤️", mine: false }],
      m2: [{ emoji: "😂", mine: false }],
    });
  });
  test("drops anything that isn't one of the six", () => {
    expect(groupReactions([{ message_id: "m1", user_id: "x", emoji: "<b>" }], "me")).toEqual({});
  });
});

describe("seenLabel", () => {
  const now = new Date("2026-12-21T15:00:00Z");
  test("under your last message, once they've read past it", () => {
    expect(seenLabel("2026-12-21T14:32:10Z", "2026-12-21T14:30:00Z", now)).toBe("Seen 14:32");
    expect(seenLabel("2026-12-20T09:05:00Z", "2026-12-20T09:00:00Z", now)).toBe("Seen 20 Dec");
  });
  test("nothing if they haven't read it, or there's nothing of yours", () => {
    expect(seenLabel("2026-12-21T14:29:00Z", "2026-12-21T14:30:00Z", now)).toBeNull();
    expect(seenLabel(null, "2026-12-21T14:30:00Z", now)).toBeNull();
    expect(seenLabel("2026-12-21T14:32:00Z", null, now)).toBeNull();
  });
});

describe("typingLabel", () => {
  test("names the other person", () => {
    expect(typingLabel("Kojo")).toBe("Kojo is typing…");
  });
});
