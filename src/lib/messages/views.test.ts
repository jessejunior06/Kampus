import { describe, expect, test } from "vitest";
import { toChatView, toMessageView, toRequestView } from "./views";

const NOW = new Date("2026-12-05T15:00:00Z");
const ME = "11111111-1111-4111-8111-111111111111";
const THEM = "22222222-2222-4222-8222-222222222222";

describe("toMessageView", () => {
  test("marks own messages and formats the time", () => {
    const view = toMessageView({ id: "m1", body: "Hi", sender_id: ME, created_at: "2026-12-05T14:30:00Z" }, ME, NOW);
    expect(view).toEqual({ id: "m1", body: "Hi", mine: true, time: "14:30", createdAt: "2026-12-05T14:30:00Z" });
  });

  test("a message with no text (a removed photo) still renders", () => {
    expect(toMessageView({ id: "m2", body: null, sender_id: THEM, created_at: "2026-12-05T14:30:00Z" }, ME, NOW))
      .toMatchObject({ body: "", mine: false });
  });
});

describe("toRequestView", () => {
  test("shows who, where, since when and what it's about", () => {
    const view = toRequestView({
      id: "r1",
      context_label: "Still available?",
      from: { display_name: "Nana", created_at: "2026-11-20T10:00:00Z", campus: { name: "KNUST" } },
      post: { title: "Desk lamp" },
    });
    expect(view).toEqual({
      id: "r1", name: "Nana", campus: "KNUST", memberSince: "Nov 2026", about: "Desk lamp", preview: "Still available?",
    });
  });

  test("falls back when the post or campus is gone", () => {
    const view = toRequestView({
      id: "r1", context_label: null,
      from: { display_name: "Nana", created_at: "2026-11-20T10:00:00Z", campus: null },
      post: null,
    });
    expect(view).toMatchObject({ campus: "Any campus", about: "a post that's no longer up", preview: undefined });
  });
});

describe("toChatView", () => {
  const row = {
    conversation_id: "c1", last_message_at: "2026-12-05T14:00:00Z", other_id: THEM, other_name: "Ama",
    post_title: "Desk lamp", last_body: "Come by at 4", last_sender: THEM, unread: 12,
  };

  test("names the other person, the last message and caps unread", () => {
    expect(toChatView(row, ME, NOW)).toEqual({
      id: "c1", name: "Ama", about: "Desk lamp", snippet: "Come by at 4", time: "14:00", unread: "9+",
    });
  });

  test("prefixes your own last message and handles a new, empty chat", () => {
    expect(toChatView({ ...row, last_sender: ME, unread: 0 }, ME, NOW)).toMatchObject({ snippet: "You: Come by at 4", unread: null });
    expect(toChatView({ ...row, last_body: null, last_sender: null, other_name: null }, ME, NOW))
      .toMatchObject({ name: "Kampus student", snippet: "Say hello." });
  });
});
