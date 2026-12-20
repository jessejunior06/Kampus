// The Friends tab on Home (migration 26): posts from people you've added.
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createPost, createUser } from "./db";

let db: PGlite;

const friendsFeed = async (uid: string) =>
  (await asUser<{ id: string }>(db, uid, "select id from feed_page('friends', 0, 50)")).map((r) => r.id);

beforeAll(async () => {
  db = await createDb();
}, 60_000);

describe("feed_page friends", () => {
  test("shows posts from people you added, newest first, and no one else's", async () => {
    const me = await createUser(db);
    const [friend, oneWay, stranger] = [await createUser(db, { tier: 1 }), await createUser(db, { tier: 1 }), await createUser(db, { tier: 1 })];
    await db.query("insert into connections (from_user_id, to_user_id) values ($1, $2), ($2, $1), ($1, $3)", [me, friend, oneWay]);
    const older = await createPost(db, friend);
    await db.query("update posts set created_at = now() - interval '1 hour' where id = $1", [older]);
    const newer = await createPost(db, oneWay);
    const strangers = await createPost(db, stranger);

    const ids = await friendsFeed(me);
    expect(ids).toEqual([newer, older]);
    expect(ids).not.toContain(strangers);
  });

  test("someone adding you doesn't put their posts in your Friends tab", async () => {
    const me = await createUser(db);
    const fan = await createUser(db, { tier: 1 });
    await db.query("insert into connections (from_user_id, to_user_id) values ($1, $2)", [fan, me]);
    await createPost(db, fan);
    expect(await friendsFeed(me)).toEqual([]);
  });

  test("sold posts and blocked people stay out", async () => {
    const me = await createUser(db);
    const [a, b] = [await createUser(db, { tier: 1 }), await createUser(db, { tier: 1 })];
    await db.query("insert into connections (from_user_id, to_user_id) values ($1, $2), ($1, $3)", [me, a, b]);
    const sold = await createPost(db, a);
    await db.query("update posts set sale_state = 'sold' where id = $1", [sold]);
    await createPost(db, b);
    await db.query("insert into blocks (blocker_id, blocked_id) values ($1, $2)", [b, me]);
    expect(await friendsFeed(me)).toEqual([]);
  });

  test("the other modes still work and unknown ones are refused", async () => {
    const me = await createUser(db);
    await expect(asUser(db, me, "select id from feed_page('fresh', 0, 5)")).resolves.toBeDefined();
    await expect(asUser(db, me, "select id from feed_page('everyone', 0, 5)")).rejects.toThrow(/unknown feed mode/);
  });
});
