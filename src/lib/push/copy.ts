/**
 * What a push notification says. SECURITY: never message text (§10, and the
 * product decision of 2026-12-10): push travels through Apple's and Google's
 * servers, so it carries only who and what about.
 */
export type PushPayload = { title: string; body: string; url: string; tag: string };

const TITLE_MAX = 40;
const BODY_MAX = 80;
const NAME_MAX = 30;
const POST_MAX = 40;

const cut = (text: string, max: number) => (text.length <= max ? text : `${text.slice(0, max - 1)}…`);

export function pushForMessage(sender: string, postTitle: string | null, conversationId: string): PushPayload {
  return {
    title: cut(sender, TITLE_MAX),
    body: cut(postTitle ? `New message · About: ${cut(postTitle, POST_MAX)}` : "New message", BODY_MAX),
    url: `/chats/${conversationId}`,
    tag: `chat-${conversationId}`,
  };
}

export function pushForRequest(sender: string, postTitle: string | null): PushPayload {
  const name = cut(sender, NAME_MAX);
  return {
    title: "New message request",
    body: cut(postTitle ? `${name} wants to talk about ${cut(postTitle, POST_MAX)}.` : `${name} wants to message you.`, BODY_MAX),
    url: "/chats",
    tag: "requests",
  };
}

export function pushForAccepted(name: string, conversationId: string): PushPayload {
  return {
    title: "Request accepted",
    body: cut(`${cut(name, NAME_MAX)} accepted. You can message them now.`, BODY_MAX),
    url: `/chats/${conversationId}`,
    tag: `chat-${conversationId}`,
  };
}

/** To the buyer when the seller confirms: their copy of the receipt. */
export function pushForHandover(postTitle: string | null, handoverId: string): PushPayload {
  return {
    title: "Handover confirmed",
    body: cut(postTitle ? `Your receipt for ${cut(postTitle, POST_MAX)} is ready.` : "Your receipt is ready.", BODY_MAX),
    url: `/handover/${handoverId}`,
    tag: `handover-${handoverId}`,
  };
}

export function pushForVerification(decision: "approve" | "reject"): PushPayload {
  return decision === "approve"
    ? { title: "You're a confirmed student", body: "You can post on SlydThru now.", url: "/create", tag: "verification" }
    : { title: "Your student ID wasn't approved", body: "See why, then upload it again.", url: "/verify", tag: "verification" };
}

/** To the person someone added (migration 21). */
export function pushForAdded(name: string, username: string | null): PushPayload {
  const who = cut(name, NAME_MAX);
  return {
    title: cut(username ? `${who} (@${username}) added you` : `${who} added you`, TITLE_MAX + 25),
    body: "Add them back to chat without a request.",
    url: "/chats",
    tag: "adds",
  };
}

/** To the person who added first, when the other adds them back. */
export function pushForFriends(name: string, conversationId: string): PushPayload {
  return {
    title: cut(`${cut(name, NAME_MAX)} added you back`, TITLE_MAX + 25),
    body: "You're friends now. You can message each other.",
    url: `/chats/${conversationId}`,
    tag: `chat-${conversationId}`,
  };
}
