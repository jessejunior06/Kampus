// In-app notifications (migration 25): likes, comments, adds, accepted requests, handovers.
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createPost, createUser } from "./db";

let db: PGlite;

type Row = { type: string; payload: Record<string, unknown>; read_at: string | null; actor_name: string | null; post_title: string | null };

const list = (uid: string) =>
  asUser<Row>(db, uid, "select type, payload, read_at, actor_name, post_title from notification_list(50)");
const unread = async (uid: string) =>
  (await asUser<{ n: number }>(db, uid, "select notification_unread_count() as n"))[0].n;

beforeAll(async () => {
  db = await createDb();
}, 60_000);

describe("likes", () => {
  test("a like tells the author, and more likes update the same unread row", async () => {
    const author = await createUser(db, { tier: 1 });
    const [a, b] = [await createUser(db), await createUser(db)];
    const post = await createPost(db, author);
    await asUser(db, a, "insert into post_likes (post_id, user_id) values ($1, $2)", [post, a]);
    await asUser(db, b, "insert into post_likes (post_id, user_id) values ($1, $2)", [post, b]);
    const rows = await list(author);
    expect(rows).toHaveLength(1);
    expect(rows[0].type).toBe("post_liked");
    expect(rows[0].payload.count).toBe(2);
    expect(rows[0].payload.actor_id).toBe(b);
    expect(rows[0].post_title).toBe("Desk lamp");
  });

  test("liking your own post tells no one", async () => {
    const author = await createUser(db, { tier: 1 });
    const post = await createPost(db, author);
    await asUser(db, author, "insert into post_likes (post_id, user_id) values ($1, $2)", [post, author]);
    expect(await list(author)).toEqual([]);
  });
});

describe("comments, adds, requests and handovers", () => {
  test("a comment tells the author", async () => {
    const author = await createUser(db, { tier: 1 });
    const fan = await createUser(db);
    const post = await createPost(db, author);
    await asUser(db, fan, "insert into comments (post_id, author_id, body) values ($1, $2, 'Still there?')", [post, fan]);
    const [row] = await list(author);
    expect(row.type).toBe("post_commented");
    expect(row.payload.actor_id).toBe(fan);
  });

  test("an add, then an add back", async () => {
    const [a, b] = [await createUser(db), await createUser(db)];
    await asUser(db, a, "select add_person($1)", [b]);
    expect((await list(b)).map((r) => r.type)).toEqual(["added_you"]);
    await asUser(db, b, "select add_person($1)", [a]);
    expect((await list(a)).map((r) => r.type)).toEqual(["friends"]);
  });

  test("adding the same person again within a day doesn't repeat it", async () => {
    const [a, b] = [await createUser(db), await createUser(db)];
    await asUser(db, a, "select add_person($1)", [b]);
    await asUser(db, a, "delete from connections where from_user_id = $1", [a]);
    await asUser(db, a, "select add_person($1)", [b]);
    expect(await list(b)).toHaveLength(1);
  });

  test("an accepted request tells the sender, with the chat", async () => {
    const seller = await createUser(db, { tier: 1 });
    const buyer = await createUser(db, { cooldownPassed: true });
    const post = await createPost(db, seller);
    const [req] = await asUser<{ id: string }>(db, buyer,
      "insert into message_requests (from_user_id, to_user_id, post_id) values ($1, $2, $3) returning id", [buyer, seller, post]);
    const [{ conv }] = await asUser<{ conv: string }>(db, seller, "select accept_message_request($1) as conv", [req.id]);
    const [row] = await list(buyer);
    expect(row.type).toBe("request_accepted");
    expect(row.payload.conversation_id).toBe(conv);
  });

  test("a confirmed handover tells the buyer", async () => {
    const seller = await createUser(db, { tier: 1 });
    const buyer = await createUser(db);
    const post = await createPost(db, seller);
    const [h] = (await db.query<{ id: string }>(
      `insert into handovers (post_id, buyer_id, seller_id, token_hash, expires_at)
       values ($1, $2, $3, 'x', now() + interval '10 minutes') returning id`, [post, buyer, seller])).rows;
    await db.query("update handovers set confirmed_at = now(), confirmed_by = $2 where id = $1", [h.id, seller]);
    const [row] = await list(buyer);
    expect(row.type).toBe("handover_confirmed");
    expect(row.payload.handover_id).toBe(h.id);
  });
});

describe("reading", () => {
  test("blocked people's notifications are hidden, and new ones aren't made", async () => {
    const author = await createUser(db, { tier: 1 });
    const fan = await createUser(db);
    const post = await createPost(db, author);
    await asUser(db, fan, "insert into comments (post_id, author_id, body) values ($1, $2, 'Hi')", [post, fan]);
    await db.query("insert into blocks (blocker_id, blocked_id) values ($1, $2)", [author, fan]);
    expect(await list(author)).toEqual([]);
    await db.query("insert into comments (post_id, author_id, body) values ($1, $2, 'Hi again')", [post, fan]);
    expect((await db.query("select 1 from notifications where user_id = $1", [author])).rows).toHaveLength(1);
  });

  test("the unread count and marking everything read", async () => {
    const author = await createUser(db, { tier: 1 });
    const post = await createPost(db, author);
    for (const n of [1, 2]) {
      const fan = await createUser(db);
      await asUser(db, fan, `insert into comments (post_id, author_id, body) values ($1, $2, 'c${n}')`, [post, fan]);
    }
    expect(await unread(author)).toBe(2);
    await asUser(db, author, "select mark_notifications_read()");
    expect(await unread(author)).toBe(0);
    expect((await list(author)).every((r) => r.read_at !== null)).toBe(true);
  });

  test("system notices show with no person", async () => {
    const me = await createUser(db);
    await db.query("insert into notifications (user_id, type) values ($1, 'reverify_due')", [me]);
    const [row] = await list(me);
    expect(row).toMatchObject({ type: "reverify_due", actor_name: null });
  });

  test("you only ever see your own", async () => {
    const author = await createUser(db, { tier: 1 });
    const fan = await createUser(db);
    const post = await createPost(db, author);
    await asUser(db, fan, "insert into comments (post_id, author_id, body) values ($1, $2, 'Hi')", [post, fan]);
    expect(await list(fan)).toEqual([]);
  });

  test("people can't write notifications themselves", async () => {
    const me = await createUser(db);
    await expect(asUser(db, me, "insert into notifications (user_id, type) values ($1, 'friends')", [me])).rejects.toThrow();
  });

  test("logged-out visitors can't read them", async () => {
    await expect(asUser(db, null, "select * from notification_list(5)")).rejects.toThrow(/permission denied/);
  });
});
