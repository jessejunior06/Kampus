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

const report = (uid: string, type: string, target: string, reason = "spam", details: string | null = null) =>
  asUser<{ evidence: Record<string, unknown> }>(db, uid,
    `insert into reports (reporter_id, target_type, target_id, reason, details, evidence)
     values ($1, $2, $3, $4, $5, '{"forged": true}') returning evidence`,
    [uid, type, target, reason, details]);
const block = (blocker: string, blocked: string) =>
  asUser(db, blocker, "insert into blocks (blocker_id, blocked_id) values ($1, $2)", [blocker, blocked]);
const unblock = (blocker: string, blocked: string) =>
  asUser(db, blocker, "delete from blocks where blocker_id = $1 and blocked_id = $2", [blocker, blocked]);

async function openChat() {
  const [{ id }] = await asUser<{ id: string }>(db, buyer,
    "insert into message_requests (from_user_id, to_user_id, post_id) values ($1, $2, $3) returning id",
    [buyer, seller, post]);
  const [{ conv }] = await asUser<{ conv: string }>(db, seller, "select accept_message_request($1) as conv", [id]);
  return conv;
}
const send = async (uid: string, conv: string, body: string) =>
  (await asUser<{ id: string }>(db, uid,
    "insert into messages (conversation_id, sender_id, body) values ($1, $2, $3) returning id", [conv, uid, body]))[0].id;

beforeAll(async () => { db = await createDb(); }, 60_000);

beforeEach(async () => {
  seller = await settledUser(1);
  buyer = await settledUser();
  post = await createPost(db, seller);
});

describe("reports", () => {
  test("the server writes the evidence, not the reporter", async () => {
    const [row] = await report(buyer, "post", post);
    expect(row.evidence).toMatchObject({ title: "Desk lamp", author_id: seller });
    expect(row.evidence).not.toHaveProperty("forged");
  });

  test("one report per person per target", async () => {
    await report(buyer, "post", post);
    await expect(report(buyer, "post", post, "counterfeit")).rejects.toThrow(/duplicate key/);
  });

  test("can't report your own post or a post that doesn't exist", async () => {
    await expect(report(seller, "post", post)).rejects.toThrow(/not available/);
    await expect(report(buyer, "post", crypto.randomUUID())).rejects.toThrow(/not available/);
  });

  test("can report someone else's comment, not your own", async () => {
    const { rows: [c] } = await db.query<{ id: string }>(
      "insert into comments (post_id, author_id, body) values ($1, $2, 'Fake') returning id", [post, seller]);
    await expect(report(buyer, "comment", c.id, "harassment")).resolves.toHaveLength(1);
    await expect(report(seller, "comment", c.id)).rejects.toThrow(/not available/);
  });

  test("only a member of the chat can report a message, and not their own", async () => {
    const conv = await openChat();
    const msg = await send(seller, conv, "Send the money first");
    const [row] = await report(buyer, "message", msg, "scam_or_no_delivery");
    expect(row.evidence).toMatchObject({ body: "Send the money first", sender_id: seller });
    await expect(report(seller, "message", msg)).rejects.toThrow(/not available/);
    await expect(report(await settledUser(), "message", msg)).rejects.toThrow(/not available/);
  });

  test("a user report keeps what they sent the reporter", async () => {
    const conv = await openChat();
    await send(seller, conv, "Answer me");
    await send(buyer, conv, "Please stop");
    const [row] = await report(buyer, "user", seller, "harassment");
    const recent = row.evidence.recent_messages as { body: string }[];
    expect(recent.map((m) => m.body)).toEqual(["Answer me"]);
  });

  test("can't report yourself", async () => {
    await expect(report(buyer, "user", buyer)).rejects.toThrow(/not available/);
  });

  test("details are capped at 500 characters", async () => {
    await expect(report(buyer, "post", post, "other", "x".repeat(501))).rejects.toThrow(/too long/);
  });

  test("10 reports a day, then blocked", async () => {
    for (let i = 0; i < 10; i++) await report(buyer, "post", await createPost(db, await settledUser(1)));
    await expect(report(buyer, "post", post)).rejects.toThrow(/report limit reached/);
  });

  test("appeals (written by the server) are not limited to one", async () => {
    const appeal = "insert into reports (reporter_id, target_type, target_id, reason, details) values ($1, 'user', $1, 'other', '[APPEAL] x')";
    await db.query(appeal, [buyer]);
    await expect(db.query(appeal, [buyer])).resolves.toBeDefined();
  });
});

describe("blocks", () => {
  test("blocking declines pending requests both ways", async () => {
    await asUser(db, buyer,
      "insert into message_requests (from_user_id, to_user_id, post_id) values ($1, $2, $3)", [buyer, seller, post]);
    await block(seller, buyer);
    const { rows } = await db.query<{ status: string }>(
      "select status from message_requests where from_user_id = $1", [buyer]);
    expect(rows).toEqual([{ status: "declined" }]);
  });

  test("a chat with someone blocked disappears for both, until unblocked", async () => {
    const conv = await openChat();
    await send(buyer, conv, "Hi");
    await block(seller, buyer);
    for (const uid of [buyer, seller]) {
      expect(await asUser(db, uid, "select * from chat_list()")).toHaveLength(0);
      expect(await asUser(db, uid, "select id from messages where conversation_id = $1", [conv])).toHaveLength(0);
      expect(await asUser(db, uid, "select id from conversations where id = $1", [conv])).toHaveLength(0);
    }
    await unblock(seller, buyer);
    expect(await asUser(db, buyer, "select * from chat_list()")).toHaveLength(1);
  });

  test("you can only remove your own blocks", async () => {
    await block(seller, buyer);
    await unblock(buyer, seller);
    const { rows } = await db.query("select 1 from blocks where blocker_id = $1", [seller]);
    expect(rows).toHaveLength(1);
  });
});
