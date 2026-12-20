import { createHash, randomBytes } from "node:crypto";
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createPost, createUser } from "./db";

let db: PGlite;
beforeAll(async () => { db = await createDb(); }, 60_000);

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

describe("hole 1: posting needs Tier 1 and an active account", () => {
  test("Tier 0 user cannot insert a post", async () => {
    const u = await createUser(db, { tier: 0 });
    await expect(asUser(db, u,
      "insert into posts (author_id, title, category) values ($1, 'x', 'Tech')", [u])).rejects.toThrow(/row-level security/);
  });

  test("Tier 1 user can insert a post", async () => {
    const u = await createUser(db, { tier: 1 });
    await expect(asUser(db, u,
      "insert into posts (author_id, title, category) values ($1, 'x', 'Tech')", [u])).resolves.toBeDefined();
  });

  test("suspended Tier 1 user cannot insert a post", async () => {
    const u = await createUser(db, { tier: 1 });
    await db.query("update profiles set status = 'suspended' where id = $1", [u]);
    await expect(asUser(db, u,
      "insert into posts (author_id, title, category) values ($1, 'x', 'Tech')", [u])).rejects.toThrow();
  });

  test("author cannot un-hide a post that moderation hid", async () => {
    const u = await createUser(db, { tier: 1 });
    const p = await createPost(db, u, "hidden");
    await expect(asUser(db, u, "update posts set status = 'published' where id = $1", [p])).rejects.toThrow(/require moderation/);
  });

  test("author can still edit the title", async () => {
    const u = await createUser(db, { tier: 1 });
    const p = await createPost(db, u);
    const rows = await asUser(db, u, "update posts set title = 'New' where id = $1 returning id", [p]);
    expect(rows).toHaveLength(1);
  });
});

describe("hole 2: handovers are confirmed only with the token", () => {
  async function setup(expiresIn = "15 minutes") {
    const seller = await createUser(db, { tier: 1 });
    const buyer = await createUser(db);
    const post = await createPost(db, seller);
    const token = randomBytes(24).toString("hex");
    const rows = await db.query<{ id: string }>(
      `insert into handovers (post_id, buyer_id, seller_id, token_hash, expires_at)
       values ($1, $2, $3, $4, now() + $5::interval) returning id`,
      [post, buyer, seller, sha256(token), expiresIn],
    );
    return { seller, buyer, post, token, id: rows.rows[0].id };
  }

  test("seller cannot set confirmed_at directly", async () => {
    const h = await setup();
    const rows = await asUser(db, h.seller,
      "update handovers set confirmed_at = now(), confirmed_by = $1 where id = $2 returning id", [h.seller, h.id])
      .catch(() => []);
    expect(rows).toHaveLength(0);
  });

  test("wrong token is rejected", async () => {
    const h = await setup();
    await expect(asUser(db, h.seller, "select confirm_handover($1, $2)", [h.id, "wrong"])).rejects.toThrow(/invalid code/);
  });

  test("right token confirms once, then is single-use", async () => {
    const h = await setup();
    await asUser(db, h.seller, "select confirm_handover($1, $2)", [h.id, h.token]);
    const { rows } = await db.query<{ confirmed_by: string }>("select confirmed_by from handovers where id = $1", [h.id]);
    expect(rows[0].confirmed_by).toBe(h.seller);
    await expect(asUser(db, h.seller, "select confirm_handover($1, $2)", [h.id, h.token])).rejects.toThrow(/already confirmed/);
  });

  test("expired token is rejected", async () => {
    const h = await setup("-1 minute");
    await expect(asUser(db, h.seller, "select confirm_handover($1, $2)", [h.id, h.token])).rejects.toThrow(/code expired/);
  });

  test("only the seller can confirm", async () => {
    const h = await setup();
    await expect(asUser(db, h.buyer, "select confirm_handover($1, $2)", [h.id, h.token])).rejects.toThrow(/not authorized/);
  });

  test("buyer cannot create a handover naming someone who is not the post's seller", async () => {
    const seller = await createUser(db, { tier: 1 });
    const fake = await createUser(db, { tier: 1 });
    const buyer = await createUser(db);
    const post = await createPost(db, seller);
    await expect(asUser(db, buyer,
      `insert into handovers (post_id, buyer_id, seller_id, token_hash, expires_at)
       values ($1, $2, $3, 'h', now() + interval '15 minutes')`, [post, buyer, fake])).rejects.toThrow();
  });

  test("buyer cannot create an already-confirmed handover", async () => {
    const seller = await createUser(db, { tier: 1 });
    const buyer = await createUser(db);
    const post = await createPost(db, seller);
    await expect(asUser(db, buyer,
      `insert into handovers (post_id, buyer_id, seller_id, token_hash, expires_at, confirmed_at, confirmed_by)
       values ($1, $2, $3, 'h', now() + interval '15 minutes', now(), $3)`, [post, buyer, seller])).rejects.toThrow();
  });
});

describe("hole 3: blocking hides posts and stops messages, both ways", () => {
  test("neither side sees the other's posts", async () => {
    const a = await createUser(db, { tier: 1 });
    const b = await createUser(db, { tier: 1 });
    const pa = await createPost(db, a);
    const pb = await createPost(db, b);
    await asUser(db, a, "insert into blocks (blocker_id, blocked_id) values ($1, $2)", [a, b]);
    expect(await asUser(db, b, "select id from posts where id = $1", [pa])).toHaveLength(0);
    expect(await asUser(db, a, "select id from posts where id = $1", [pb])).toHaveLength(0);
  });

  test("blocked user cannot send a message request", async () => {
    const a = await createUser(db, { tier: 1, cooldownPassed: true });
    const b = await createUser(db, { cooldownPassed: true });
    await asUser(db, a, "insert into blocks (blocker_id, blocked_id) values ($1, $2)", [a, b]);
    await expect(asUser(db, b,
      "insert into message_requests (from_user_id, to_user_id) values ($1, $2)", [b, a])).rejects.toThrow(/row-level security/);
  });

  test("blocked user cannot send into an existing conversation", async () => {
    const a = await createUser(db, { cooldownPassed: true });
    const b = await createUser(db, { cooldownPassed: true });
    const { rows } = await db.query<{ id: string }>("insert into conversations default values returning id");
    const conv = rows[0].id;
    await db.query("insert into conversation_members (conversation_id, user_id) values ($1, $2), ($1, $3)", [conv, a, b]);
    await asUser(db, a, "insert into blocks (blocker_id, blocked_id) values ($1, $2)", [a, b]);
    await expect(asUser(db, b,
      "insert into messages (conversation_id, sender_id, body) values ($1, $2, 'hi')", [conv, b])).rejects.toThrow(/row-level security/);
  });

  test("unblocked users still see each other's posts", async () => {
    const a = await createUser(db, { tier: 1 });
    const b = await createUser(db);
    const pa = await createPost(db, a);
    expect(await asUser(db, b, "select id from posts where id = $1", [pa])).toHaveLength(1);
  });
});

describe("hole 4: reports auto-hide content", () => {
  const report = (uid: string, post: string, reason = "spam") =>
    asUser(db, uid, "insert into reports (reporter_id, target_type, target_id, reason) values ($1, 'post', $2, $3)",
      [uid, post, reason]);
  const postStatus = async (id: string) =>
    (await db.query<{ status: string; report_count: number }>("select status, report_count from posts where id = $1", [id])).rows[0];

  test("3 reports from different users hide the post", async () => {
    const seller = await createUser(db, { tier: 1 });
    const post = await createPost(db, seller);
    for (let i = 0; i < 3; i++) await report(await createUser(db), post);
    expect(await postStatus(post)).toEqual({ status: "hidden", report_count: 3 });
  });

  test("one user reporting 3 times does not hide it", async () => {
    const seller = await createUser(db, { tier: 1 });
    const post = await createPost(db, seller);
    const r = await createUser(db);
    await report(r, post);
    // Migration 9: a second report on the same post from the same person is refused.
    await expect(report(r, post)).rejects.toThrow(/duplicate key/);
    expect(await postStatus(post)).toEqual({ status: "published", report_count: 1 });
  });

  test("a nudity report hides the post at once and is urgent", async () => {
    const seller = await createUser(db, { tier: 1 });
    const post = await createPost(db, seller);
    const r = await createUser(db);
    await report(r, post, "nudity");
    expect((await postStatus(post)).status).toBe("hidden");
    const { rows } = await db.query<{ priority: string }>("select priority from reports where target_id = $1", [post]);
    expect(rows[0].priority).toBe("urgent");
  });

  test("users cannot file anonymous or pre-triaged reports", async () => {
    const u = await createUser(db);
    const post = await createPost(db, await createUser(db, { tier: 1 }));
    await expect(asUser(db, u,
      "insert into reports (reporter_id, target_type, target_id, reason) values (null, 'post', $1, 'spam')", [post])).rejects.toThrow();
    await expect(asUser(db, u,
      "insert into reports (reporter_id, target_type, target_id, reason, status) values ($1, 'post', $2, 'spam', 'dismissed')", [u, post])).rejects.toThrow();
  });
});

describe("hole 5: logged-out visitors cannot call RPCs", () => {
  test("anon cannot call check_fingerprint", async () => {
    await expect(asUser(db, null, "select * from check_fingerprint('abc')")).rejects.toThrow(/permission denied/);
  });
  test("anon cannot call accept_message_request", async () => {
    await expect(asUser(db, null, "select accept_message_request(gen_random_uuid())")).rejects.toThrow(/permission denied/);
  });
  test("signed-in users can still call check_fingerprint (spec §7)", async () => {
    const u = await createUser(db);
    await expect(asUser(db, u, "select * from check_fingerprint('abc')")).resolves.toHaveLength(1);
  });
});

describe("storage buckets (migrations 5 and 12)", () => {
  test("only post-media and avatars are public; chat-media, pending-review and verification-docs are private; JPEG only", async () => {
    const db = await createDb();
    const { rows } = await db.query<{ id: string; public: boolean; allowed_mime_types: string[] }>(
      "select id, public, allowed_mime_types from storage.buckets order by id",
    );
    expect(rows).toEqual([
      { id: "avatars", public: true, allowed_mime_types: ["image/jpeg"] },
      { id: "chat-media", public: false, allowed_mime_types: ["image/jpeg"] },
      { id: "pending-review", public: false, allowed_mime_types: ["image/jpeg"] },
      { id: "post-media", public: true, allowed_mime_types: ["image/jpeg"] },
      { id: "verification-docs", public: false, allowed_mime_types: ["image/jpeg"] },
    ]);
  }, 60_000); // builds its own database
});
