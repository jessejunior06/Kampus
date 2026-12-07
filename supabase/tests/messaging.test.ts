import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createPost, createUser } from "./db";

let db: PGlite;
let seller: string;
let buyer: string;
let post: string;

/** An account past the 24h cooldown and the 24h link block. */
async function settledUser(tier: 0 | 1 = 0) {
  const id = await createUser(db, { tier, cooldownPassed: true });
  await db.query("update profiles set created_at = now() - interval '2 days' where id = $1", [id]);
  return id;
}

const request = (from: string, to: string, postId: string | null = post, note: string | null = null) =>
  asUser<{ id: string }>(db, from,
    "insert into message_requests (from_user_id, to_user_id, post_id, context_label) values ($1, $2, $3, $4) returning id",
    [from, to, postId, note]);
const accept = (uid: string, requestId: string) =>
  asUser<{ conv: string }>(db, uid, "select accept_message_request($1) as conv", [requestId]);
const send = (uid: string, conv: string, body: string) =>
  asUser<{ id: string }>(db, uid,
    "insert into messages (conversation_id, sender_id, body) values ($1, $2, $3) returning id", [conv, uid, body]);

/** Request + accept: returns the new conversation id. */
async function openChat() {
  const [{ id }] = await request(buyer, seller);
  const [{ conv }] = await accept(seller, id);
  return conv;
}

beforeAll(async () => { db = await createDb(); }, 60_000);

beforeEach(async () => {
  seller = await settledUser(1);
  buyer = await settledUser();
  post = await createPost(db, seller);
});

describe("message requests", () => {
  test("a buyer can request the seller of a post they can see", async () => {
    await expect(request(buyer, seller, post, "Is it still available?")).resolves.toHaveLength(1);
  });

  test("the request must go to the post's author", async () => {
    const stranger = await settledUser();
    await expect(request(buyer, stranger)).rejects.toThrow(/row-level security/);
  });

  test("the request needs a post", async () => {
    await expect(request(buyer, seller, null)).rejects.toThrow(/row-level security/);
  });

  test("can't request about a hidden post", async () => {
    const hidden = await createPost(db, seller, "hidden");
    await expect(request(buyer, seller, hidden)).rejects.toThrow(/row-level security/);
  });

  test("a suspended account can't send requests", async () => {
    await db.query("update profiles set status = 'suspended' where id = $1", [buyer]);
    await expect(request(buyer, seller)).rejects.toThrow(/row-level security/);
  });

  test("a new account is held by the 24h cooldown", async () => {
    const fresh = await createUser(db);
    await expect(request(fresh, seller)).rejects.toThrow(/cooldown/);
  });

  test("the note is capped at 200 characters", async () => {
    await expect(request(buyer, seller, post, "a".repeat(201))).rejects.toThrow(/mr_context_length/);
  });

  test("accounts under 24h old can't put links in the note", async () => {
    await db.query("update profiles set created_at = now() - interval '1 hour' where id = $1", [buyer]);
    await expect(request(buyer, seller, post, "message me on wa.me/233201234567")).rejects.toThrow(/links and phone numbers/);
  });

  test("one request per post", async () => {
    await request(buyer, seller);
    await expect(request(buyer, seller)).rejects.toThrow(/duplicate key/);
  });

  test("20 requests a day, then refused", async () => {
    await db.query(
      `insert into message_requests (from_user_id, to_user_id, created_at)
       select $1, $2, now() - interval '1 hour' from generate_series(1, 20)`, [buyer, seller]);
    await expect(request(buyer, seller)).rejects.toThrow(/request limit reached/);
  });

  test("the recipient can decline, which stamps responded_at", async () => {
    const [{ id }] = await request(buyer, seller);
    const rows = await asUser<{ status: string; responded_at: string | null }>(db, seller,
      "update message_requests set status = 'declined' where id = $1 returning status, responded_at", [id]);
    expect(rows[0].status).toBe("declined");
    expect(rows[0].responded_at).not.toBeNull();
  });

  test("the recipient can't mark a request accepted without the RPC", async () => {
    const [{ id }] = await request(buyer, seller);
    await expect(asUser(db, seller, "update message_requests set status = 'accepted' where id = $1", [id]))
      .rejects.toThrow(/accept_message_request/);
  });

  test("the recipient can't rewrite who sent the request", async () => {
    const [{ id }] = await request(buyer, seller);
    const other = await settledUser();
    await expect(asUser(db, seller,
      "update message_requests set status = 'declined', from_user_id = $2 where id = $1", [id, other]))
      .rejects.toThrow(/only be declined/);
  });

  test("a declined request can't be reopened", async () => {
    const [{ id }] = await request(buyer, seller);
    await asUser(db, seller, "update message_requests set status = 'declined' where id = $1", [id]);
    await expect(accept(seller, id)).rejects.toThrow(/already handled/);
  });
});

describe("accepting", () => {
  test("accepting opens a conversation both people can see", async () => {
    const conv = await openChat();
    for (const uid of [buyer, seller]) {
      const members = await asUser<{ user_id: string }>(db, uid,
        "select user_id from conversation_members where conversation_id = $1", [conv]);
      expect(members.map((m) => m.user_id).sort()).toEqual([buyer, seller].sort());
    }
  });

  test("only the recipient can accept", async () => {
    const [{ id }] = await request(buyer, seller);
    await expect(accept(buyer, id)).rejects.toThrow(/not authorized/);
  });

  test("can't accept after a block", async () => {
    const [{ id }] = await request(buyer, seller);
    await db.query("insert into blocks (blocker_id, blocked_id) values ($1, $2)", [buyer, seller]);
    // Migration 9: the block declines the pending request straight away.
    await expect(accept(seller, id)).rejects.toThrow(/already handled/);
  });

  test("can't accept from a suspended sender", async () => {
    const [{ id }] = await request(buyer, seller);
    await db.query("update profiles set status = 'suspended' where id = $1", [buyer]);
    await expect(accept(seller, id)).rejects.toThrow(/not available/);
  });

  test("outsiders see neither the conversation nor its members", async () => {
    const conv = await openChat();
    const outsider = await settledUser();
    expect(await asUser(db, outsider, "select id from conversations where id = $1", [conv])).toHaveLength(0);
    expect(await asUser(db, outsider, "select user_id from conversation_members where conversation_id = $1", [conv])).toHaveLength(0);
  });
});

describe("messages", () => {
  test("both members can send and read, and last_message_at moves", async () => {
    const conv = await openChat();
    await db.query("update conversations set last_message_at = now() - interval '1 day' where id = $1", [conv]);
    await send(buyer, conv, "Hi, is it still available?");
    await send(seller, conv, "Yes");
    const rows = await asUser<{ body: string }>(db, buyer, "select body from messages where conversation_id = $1", [conv]);
    expect(rows).toHaveLength(2);
    const { rows: [c] } = await db.query<{ fresh: boolean }>(
      "select last_message_at > now() - interval '1 minute' as fresh from conversations where id = $1", [conv]);
    expect(c.fresh).toBe(true);
  });

  test("outsiders can't read or send", async () => {
    const conv = await openChat();
    await send(buyer, conv, "Hi");
    const outsider = await settledUser();
    expect(await asUser(db, outsider, "select id from messages where conversation_id = $1", [conv])).toHaveLength(0);
    await expect(send(outsider, conv, "Hello")).rejects.toThrow(/row-level security/);
  });

  test("messages are 1–1000 characters", async () => {
    const conv = await openChat();
    await expect(send(buyer, conv, "   ")).rejects.toThrow(/messages_body_length/);
    await expect(send(buyer, conv, "a".repeat(1001))).rejects.toThrow(/messages_body_length/);
  });

  test("users can't attach media directly (photos come later)", async () => {
    const conv = await openChat();
    await expect(asUser(db, buyer,
      "insert into messages (conversation_id, sender_id, body, media_path) values ($1, $2, 'x', 'someone/else.jpg')", [conv, buyer]))
      .rejects.toThrow(/row-level security/);
  });

  test("a member still in their cooldown can't send", async () => {
    const conv = await openChat();
    await db.query("update profiles set can_send_messages_after = now() + interval '5 hours' where id = $1", [seller]);
    await expect(send(seller, conv, "Hi")).rejects.toThrow(/cooldown/);
  });

  test("accounts under 24h old can't send links or phone numbers", async () => {
    const conv = await openChat();
    await db.query("update profiles set created_at = now() - interval '1 hour' where id = $1", [seller]);
    await expect(send(seller, conv, "call 024 123 4567")).rejects.toThrow(/links and phone numbers/);
    await expect(send(seller, conv, "See you at the library")).resolves.toHaveLength(1);
  });

  test("100 messages an hour, then refused", async () => {
    const conv = await openChat();
    await db.query(
      `insert into messages (conversation_id, sender_id, body, created_at)
       select $1, $2, 'x', now() - interval '10 minutes' from generate_series(1, 100)`, [conv, buyer]);
    await expect(send(buyer, conv, "one more")).rejects.toThrow(/message limit reached/);
  });

  test("users can't edit or delete messages", async () => {
    const conv = await openChat();
    const [{ id }] = await send(buyer, conv, "Hi");
    expect(await asUser(db, buyer, "update messages set body = 'edited' where id = $1 returning id", [id])).toHaveLength(0);
    expect(await asUser(db, buyer, "delete from messages where id = $1 returning id", [id])).toHaveLength(0);
  });
});

describe("read state", () => {
  test("mark_conversation_read stamps only the caller's membership", async () => {
    const conv = await openChat();
    await asUser(db, buyer, "select mark_conversation_read($1)", [conv]);
    const { rows } = await db.query<{ user_id: string; read: boolean }>(
      "select user_id, last_read_at is not null as read from conversation_members where conversation_id = $1", [conv]);
    expect(Object.fromEntries(rows.map((r) => [r.user_id, r.read]))).toEqual({ [buyer]: true, [seller]: false });
  });

  test("users can't move their membership into another conversation", async () => {
    const conv = await openChat();
    const { rows: [other] } = await db.query<{ id: string }>("insert into conversations default values returning id");
    expect(await asUser(db, buyer,
      "update conversation_members set conversation_id = $1 where conversation_id = $2 returning user_id", [other.id, conv]))
      .toHaveLength(0);
  });

  test("chat_list shows the other person, last message and unread count", async () => {
    const conv = await openChat();
    await send(seller, conv, "Yes, still here");
    await send(seller, conv, "Come by at 4");
    const rows = await asUser<{ conversation_id: string; other_id: string; last_body: string; unread: number; post_title: string }>(
      db, buyer, "select * from chat_list()");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ conversation_id: conv, other_id: seller, last_body: "Come by at 4", unread: 2, post_title: "Desk lamp" });
    await asUser(db, buyer, "select mark_conversation_read($1)", [conv]);
    const [after] = await asUser<{ unread: number }>(db, buyer, "select unread from chat_list()");
    expect(after.unread).toBe(0);
  });

  test("anon can't call the chat RPCs", async () => {
    await expect(asUser(db, null, "select * from chat_list()")).rejects.toThrow(/permission denied/);
    await expect(asUser(db, null, "select mark_conversation_read(gen_random_uuid())")).rejects.toThrow(/permission denied/);
  });
});
