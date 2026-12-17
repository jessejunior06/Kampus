import { describe, expect, test } from "vitest";
import { pushForAccepted, pushForAdded, pushForFriends, pushForMessage, pushForRequest, pushForVerification } from "./copy";

const CONV = "7c2f4b9e-1d3a-4c5b-8e6f-0a1b2c3d4e5f";

describe("push copy", () => {
  test("a new message names the sender and the post, never the text", () => {
    expect(pushForMessage("Ama", "Desk lamp", CONV)).toEqual({
      title: "Ama",
      body: "New message · About: Desk lamp",
      url: `/chats/${CONV}`,
      tag: `chat-${CONV}`,
    });
  });

  test("a message with no post says only that it's new", () => {
    expect(pushForMessage("Ama", null, CONV).body).toBe("New message");
  });

  test("a request goes to the Requests tab", () => {
    expect(pushForRequest("Kofi", "Hair braiding")).toEqual({
      title: "New message request",
      body: "Kofi wants to talk about Hair braiding.",
      url: "/chats",
      tag: "requests",
    });
    expect(pushForRequest("Kofi", null).body).toBe("Kofi wants to message you.");
  });

  test("an accepted request opens the chat", () => {
    expect(pushForAccepted("Esi", CONV)).toMatchObject({
      title: "Request accepted",
      body: "Esi accepted. You can message them now.",
      url: `/chats/${CONV}`,
    });
  });

  test("verification results point to where to go next", () => {
    expect(pushForVerification("approve")).toMatchObject({ title: "You're a confirmed student", url: "/create" });
    expect(pushForVerification("reject")).toMatchObject({ title: "Your student ID wasn't approved", url: "/verify" });
  });

  test("long names and titles are cut short", () => {
    const p = pushForMessage("A".repeat(200), "B".repeat(200), CONV);
    expect(p.title.length).toBeLessThanOrEqual(40);
    expect(p.body.length).toBeLessThanOrEqual(80);
  });

  test("copy has no exclamation marks", () => {
    const all = [
      pushForMessage("Ama", "Lamp", CONV), pushForRequest("Ama", "Lamp"), pushForAccepted("Ama", CONV),
      pushForVerification("approve"), pushForVerification("reject"),
    ];
    for (const p of all) expect(`${p.title} ${p.body}`).not.toMatch(/!/);
  });
});

describe("adding people", () => {
  test("an add names who added you, with their username, and opens Chats", () => {
    expect(pushForAdded("Ama", "ama.k")).toEqual({
      title: "Ama (@ama.k) added you",
      body: "Add them back to chat without a request.",
      url: "/chats",
      tag: "adds",
    });
    expect(pushForAdded("Ama", null).title).toBe("Ama added you");
  });

  test("adding back opens the chat", () => {
    expect(pushForFriends("Kofi", CONV)).toEqual({
      title: "Kofi added you back",
      body: "You're friends now. You can message each other.",
      url: `/chats/${CONV}`,
      tag: `chat-${CONV}`,
    });
  });
});
