import { describe, expect, test } from "vitest";
import {
  MESSAGE_MAX,
  NOTE_MAX,
  cooldownMessage,
  memberSince,
  messageErrorMessage,
  messageTime,
  parseMessage,
  parseNote,
  unreadLabel,
  chatsBadge, BUYING_BANNER, chatBanner, FRIENDS_BANNER,
} from "./input";

describe("chatsBadge", () => {
  test("counts chats with unread messages plus requests waiting for a reply", () => {
    expect(chatsBadge([3, 0, 1], 2)).toBe("4");
  });
  test("counts a chat once however many messages are unread", () => {
    expect(chatsBadge([12], 0)).toBe("1");
  });
  test("also counts people waiting to be added back", () => {
    expect(chatsBadge([1, 0], 1, 2)).toBe("4");
    expect(chatsBadge([], 0, 1)).toBe("1");
  });
  test("hides at zero and caps at 9+", () => {
    expect(chatsBadge([0, 0], 0)).toBeNull();
    expect(chatsBadge([1, 1, 1], 8)).toBe("9+");
  });
});

const NOW = new Date("2026-12-05T15:00:00Z");

describe("parseNote", () => {
  test("is optional: empty or missing becomes null", () => {
    expect(parseNote(undefined)).toEqual({ ok: true, note: null });
    expect(parseNote("   ")).toEqual({ ok: true, note: null });
  });

  test("trims and keeps up to 200 characters", () => {
    expect(parseNote("  Still available?  ")).toEqual({ ok: true, note: "Still available?" });
    expect(parseNote("a".repeat(NOTE_MAX))).toMatchObject({ ok: true });
  });

  test("refuses anything longer, or not text", () => {
    expect(parseNote("a".repeat(NOTE_MAX + 1))).toMatchObject({ ok: false });
    expect(parseNote(42)).toMatchObject({ ok: false });
  });
});

describe("parseMessage", () => {
  test("trims and accepts 1–1000 characters", () => {
    expect(parseMessage("  Hi  ")).toEqual({ ok: true, body: "Hi" });
    expect(parseMessage("a".repeat(MESSAGE_MAX))).toMatchObject({ ok: true });
  });

  test("refuses empty, too long or non-text", () => {
    expect(parseMessage("  ")).toMatchObject({ ok: false });
    expect(parseMessage("a".repeat(MESSAGE_MAX + 1))).toMatchObject({ ok: false });
    expect(parseMessage(null)).toMatchObject({ ok: false });
  });
});

describe("messageErrorMessage", () => {
  test("maps each database refusal to SlydThru copy", () => {
    expect(messageErrorMessage("links and phone numbers are blocked for new accounts")).toMatch(/first 24 hours/);
    expect(messageErrorMessage("request limit reached (20 per day)")).toMatch(/20 requests/);
    expect(messageErrorMessage("message limit reached (100 per hour)")).toMatch(/100 messages/);
    expect(messageErrorMessage('duplicate key value violates unique constraint "message_requests_from_user_id_to_user_id_post_id_key"'))
      .toMatch(/already sent/);
    expect(messageErrorMessage("new row violates row-level security policy")).toMatch(/can't message/);
  });

  test("anything else is the generic connection error", () => {
    expect(messageErrorMessage("boom")).toBe("Couldn't send that. Check your connection and try again.");
  });
});

describe("cooldownMessage", () => {
  test("rounds up to whole hours", () => {
    expect(cooldownMessage(new Date("2026-12-05T20:10:00Z"), NOW)).toBe("You can send messages in 6h.");
    expect(cooldownMessage(new Date("2026-12-05T15:20:00Z"), NOW)).toBe("You can send messages in 1h.");
  });

  test("is null once the cooldown has passed", () => {
    expect(cooldownMessage(new Date("2026-12-05T14:00:00Z"), NOW)).toBeNull();
  });
});

describe("messageTime", () => {
  test("today shows the clock (UTC, Ghana time)", () => {
    expect(messageTime("2026-12-05T09:05:00Z", NOW)).toBe("09:05");
  });

  test("earlier days show the date", () => {
    expect(messageTime("2026-12-04T23:59:00Z", NOW)).toBe("4 Dec");
  });
});

test("memberSince shows month and year", () => {
  expect(memberSince("2026-11-20T10:00:00Z")).toBe("Nov 2026");
});

test("unreadLabel caps at 9+ and hides zero", () => {
  expect(unreadLabel(0)).toBeNull();
  expect(unreadLabel(3)).toBe("3");
  expect(unreadLabel(12)).toBe("9+");
});

describe("chatBanner", () => {
  test("friends chatting with no post get the friends line", () => {
    expect(chatBanner(true, false)).toBe(FRIENDS_BANNER);
  });

  test("everyone else gets the buying warning", () => {
    expect(chatBanner(true, true)).toBe(BUYING_BANNER);
    expect(chatBanner(false, false)).toBe(BUYING_BANNER);
    expect(chatBanner(false, true)).toBe(BUYING_BANNER);
  });
});
