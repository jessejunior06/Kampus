import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createPost, createUser } from "./db";

let db: PGlite;
let seller: string;
let buyer: string;
let conv: string;

const uuid = () => crypto.randomUUID();

async function settledUser(tier: 0 | 1 = 0) {
  const id = await createUser(db, { tier, cooldownPassed: true });
  await db.query("update profiles set created_at = now() - interval '2 days' where id = $1", [id]);
  return id;
}

/** A conversation between buyer and seller, made directly as superuser. */
async function chatBetween(a: string, b: string) {
  const post = await createPost(db, b);
  const { rows: [c] } = await db.query<{ id: string }>("insert into conversations (post_id) values ($1) returning id", [post]);
  await db.query("insert into conversation_members (conversation_id, user_id) values ($1, $2), ($1, $3)", [c.id, a, b]);
  return c.id;
}

const sendPhoto = (uid: string, conversation: string, path: string, extra = "") =>
  asUser<{ id: string; hours: number }>(db, uid,
    `insert into messages (conversation_id, sender_id, media_path${extra ? ", media_expires_at" : ""})
     values ($1, $2, $3${extra ? `, ${extra}` : ""})
     returning id, round(extract(epoch from media_expires_at - now()) / 3600)::int as hours`,
    [conversation, uid, path]);

const sendText = (uid: string, conversation: string, body: string, replyTo: string | null = null) =>
  asUser<{ id: string }>(db, uid,
    "insert into messages (conversation_id, sender_id, body, reply_to_id) values ($1, $2, $3, $4) returning id",
    [conversation, uid, body, replyTo]);

beforeAll(async () => { db = await createDb(); }, 60_000);

beforeEach(async () => {
  seller = await settledUser(1);
  buyer = await settledUser();
  conv = await chatBetween(buyer, seller);
});

describe("chat photos", () => {
  test("the chat-media bucket exists and is private (§10 Storage)", async () => {
    const { rows } = await db.query<{ public: boolean }>("select public from storage.buckets where id = 'chat-media'");
    expect(rows).toEqual([{ public: false }]);
  });

  test("a member sends a photo under their own folder; it expires in 24 hours", async () => {
    const [row] = await sendPhoto(buyer, conv, `${conv}/${buyer}/${uuid()}.jpg`);
    expect(row.hours).toBe(24);
  });

  test("the sender can't choose a later expiry", async () => {
    const [row] = await sendPhoto(buyer, conv, `${conv}/${buyer}/${uuid()}.jpg`, "now() + interval '30 days'");
    expect(row.hours).toBe(24);
  });

  test("paths outside the sender's folder in this chat are refused", async () => {
    const other = await chatBetween(buyer, await settledUser(1));
    await expect(sendPhoto(buyer, conv, `${conv}/${seller}/${uuid()}.jpg`)).rejects.toThrow(/row-level security/);
    await expect(sendPhoto(buyer, conv, `${other}/${buyer}/${uuid()}.jpg`)).rejects.toThrow(/row-level security/);
    await expect(sendPhoto(buyer, conv, `${conv}/${buyer}/../x.jpg`)).rejects.toThrow(/row-level security/);
  });

  test("an empty message with only an expiry date is refused", async () => {
    await expect(asUser(db, buyer,
      "insert into messages (conversation_id, sender_id, media_expires_at) values ($1, $2, now())", [conv, buyer]))
      .rejects.toThrow(/messages_not_empty/);
  });

  test("outsiders can't send photos into the chat", async () => {
    const outsider = await settledUser();
    await expect(sendPhoto(outsider, conv, `${conv}/${outsider}/${uuid()}.jpg`)).rejects.toThrow(/row-level security/);
  });
});

describe("replies", () => {
  test("a reply points at a message in the same chat", async () => {
    const [original] = await sendText(seller, conv, "Still have the lamp?");
    const [reply] = await sendText(buyer, conv, "Yes, Hall 6", original.id);
    const rows = await asUser<{ reply_to_id: string }>(db, seller,
      "select reply_to_id from messages where id = $1", [reply.id]);
    expect(rows).toEqual([{ reply_to_id: original.id }]);
  });

  test("a reply to a message from another chat is refused", async () => {
    const elsewhere = await chatBetween(buyer, await settledUser(1));
    const [foreign] = await sendText(buyer, elsewhere, "Other chat");
    await expect(sendText(buyer, conv, "Sneaky", foreign.id)).rejects.toThrow(/reply is not in this chat/);
  });

  test("a deleted original leaves the reply in place", async () => {
    const [original] = await sendText(seller, conv, "Gone soon");
    const [reply] = await sendText(buyer, conv, "Ok", original.id);
    await db.query("delete from messages where id = $1", [original.id]);
    const { rows } = await db.query<{ reply_to_id: string | null }>("select reply_to_id from messages where id = $1", [reply.id]);
    expect(rows).toEqual([{ reply_to_id: null }]);
  });
});
