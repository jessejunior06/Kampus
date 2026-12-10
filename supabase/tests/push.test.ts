// Push subscriptions: one row per browser. The server writes them (service
// role); students can only see and remove their own.
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createUser } from "./db";

let db: PGlite;

const endpoint = (n: string) => `https://fcm.googleapis.com/fcm/send/${n}`;

async function subscribe(uid: string, ep: string) {
  await db.query(
    "insert into push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, $2, 'p256dh-key', 'auth-key')",
    [uid, ep]);
}

beforeAll(async () => {
  db = await createDb();
}, 60_000);

describe("push_subscriptions", () => {
  test("students see only their own devices", async () => {
    const me = await createUser(db);
    const other = await createUser(db);
    await subscribe(me, endpoint("mine"));
    await subscribe(other, endpoint("theirs"));
    const rows = await asUser<{ endpoint: string }>(db, me, "select endpoint from push_subscriptions");
    expect(rows.map((r) => r.endpoint)).toEqual([endpoint("mine")]);
  });

  test("students can remove their own device but not someone else's", async () => {
    const me = await createUser(db);
    const other = await createUser(db);
    await subscribe(me, endpoint("me-del"));
    await subscribe(other, endpoint("other-del"));
    await asUser(db, me, "delete from push_subscriptions where endpoint = any($1)", [[endpoint("me-del"), endpoint("other-del")]]);
    const left = (await db.query<{ endpoint: string }>(
      "select endpoint from push_subscriptions where endpoint = any($1)", [[endpoint("me-del"), endpoint("other-del")]])).rows;
    expect(left.map((r) => r.endpoint)).toEqual([endpoint("other-del")]);
  });

  test("students can't add or change rows directly", async () => {
    const me = await createUser(db);
    await expect(asUser(db, me,
      "insert into push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, $2, 'a', 'b')", [me, endpoint("direct")]))
      .rejects.toThrow();
    await subscribe(me, endpoint("upd"));
    await expect(asUser(db, me, "update push_subscriptions set auth = 'x' where user_id = $1", [me])).rejects.toThrow();
  });

  test("one row per endpoint, https only", async () => {
    const me = await createUser(db);
    await subscribe(me, endpoint("dup"));
    await expect(subscribe(me, endpoint("dup"))).rejects.toThrow();
    await expect(subscribe(me, "http://insecure.example/push")).rejects.toThrow();
  });

  test("deleting the account removes its devices", async () => {
    const me = await createUser(db);
    await subscribe(me, endpoint("gone"));
    await db.query("delete from auth.users where id = $1", [me]);
    expect((await db.query("select 1 from push_subscriptions where endpoint = $1", [endpoint("gone")])).rows).toEqual([]);
  });
});
