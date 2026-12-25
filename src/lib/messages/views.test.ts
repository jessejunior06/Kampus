import { describe, expect, test } from "vitest";
import { toChatView, toMessageView, toRequestView } from "./views";

const NOW = new Date("2026-12-05T15:00:00Z");
const ME = "11111111-1111-4111-8111-111111111111";
const THEM = "22222222-2222-4222-8222-222222222222";

describe("toMessageView", () => {
  const base = {
    id: "m1", body: "Hi", sender_id: ME, created_at: "2026-12-05T14:30:00Z",
    media_path: null, media_expires_at: null, reply: null,
  };

  test("marks own messages and formats the time", () => {
    expect(toMessageView(base, ME, NOW)).toEqual({
      id: "m1", body: "Hi", mine: true, time: "14:30", createdAt: "2026-12-05T14:30:00Z", photo: null, replyTo: null,
    });
  });

  test("a message with no text (a removed photo) still renders", () => {
    expect(toMessageView({ ...base, body: null, sender_id: THEM }, ME, NOW)).toMatchObject({ body: "", mine: false });
  });

  test("a photo is live until it expires, then shows as expired; the path never leaves the server", () => {
    const live = toMessageView({ ...base, media_path: "c/u/p.jpg", media_expires_at: "2026-12-06T14:30:00Z" }, ME, NOW);
    expect(live.photo).toBe("live");
    expect(JSON.stringify(live)).not.toContain("c/u/p.jpg");
    expect(toMessageView({ ...base, media_expires_at: "2026-12-05T14:00:00Z" }, ME, NOW).photo).toBe("expired");
  });

  test("a reply quotes the original, shortened, and says whose it was", () => {
    const long = "x".repeat(200);
    const view = toMessageView({
      ...base, reply: { id: "m0", body: long, sender_id: THEM, media_path: null, media_expires_at: null },
    }, ME, NOW);
    expect(view.replyTo).toMatchObject({ id: "m0", mine: false });
    expect(view.replyTo?.text.length).toBeLessThanOrEqual(80);
  });

  test("a reply to a photo with no caption says Photo", () => {
    const view = toMessageView({
      ...base, reply: { id: "m0", body: null, sender_id: ME, media_path: "c/u/p.jpg", media_expires_at: null },
    }, ME, NOW);
    expect(view.replyTo).toEqual({ id: "m0", mine: true, text: "Photo" });
  });
});

describe("toRequestView", () => {
  test("shows who, where, since when and what it's about", () => {
    const view = toRequestView({
      id: "r1",
      context_label: "Still available?",
      from: { display_name: "Nana", username: "nana.k", created_at: "2026-11-20T10:00:00Z", campus: { name: "KNUST" } },
      post: { title: "Desk lamp" },
    });
    expect(view).toEqual({
      id: "r1", name: "Nana", username: "nana.k", campus: "KNUST", memberSince: "Nov 2026", about: "Desk lamp", preview: "Still available?",
    });
  });

  test("falls back when the post or campus is gone", () => {
    const view = toRequestView({
      id: "r1", context_label: null,
      from: { display_name: "Nana", username: null, created_at: "2026-11-20T10:00:00Z", campus: null },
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
      .toMatchObject({ name: "SlydThru student", snippet: "Say hello." });
  });

  test("a last message with no text was a photo", () => {
    expect(toChatView({ ...row, last_body: null }, ME, NOW)).toMatchObject({ snippet: "Photo" });
    expect(toChatView({ ...row, last_body: null, last_sender: ME }, ME, NOW)).toMatchObject({ snippet: "You: Photo" });
  });
});
