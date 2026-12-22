// Expo push tokens (migration 32): one row per app install. Like web push, only the
// server writes rows (service role); students can see and remove their own.
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createUser } from "./db";

let db: PGlite;

const token = (n: string) => `ExponentPushToken[${n}]`;

async function register(uid: string, t: string, platform = "ios") {
  await db.query("insert into push_tokens (user_id, token, platform) values ($1, $2, $3)", [uid, t, platform]);
}

beforeAll(async () => {
  db = await createDb();
}, 60_000);

describe("push_tokens", () => {
  test("students see only their own installs", async () => {
    const me = await createUser(db);
    const other = await createUser(db);
    await register(me, token("mine"));
    await register(other, token("theirs"));
    const rows = await asUser<{ token: string }>(db, me, "select token from push_tokens");
    expect(rows.map((r) => r.token)).toEqual([token("mine")]);
  });

  test("students can remove their own install but not someone else's", async () => {
    const me = await createUser(db);
    const other = await createUser(db);
    await register(me, token("me-del"));
    await register(other, token("other-del"));
    await asUser(db, me, "delete from push_tokens where token = any($1)", [[token("me-del"), token("other-del")]]);
    const left = (await db.query<{ token: string }>(
      "select token from push_tokens where token = any($1)", [[token("me-del"), token("other-del")]])).rows;
    expect(left.map((r) => r.token)).toEqual([token("other-del")]);
  });

  test("students can't add or change rows directly", async () => {
    const me = await createUser(db);
    await expect(asUser(db, me, "insert into push_tokens (user_id, token, platform) values ($1, $2, 'ios')", [me, token("direct")]))
      .rejects.toThrow();
    await register(me, token("upd"));
    await expect(asUser(db, me, "update push_tokens set platform = 'android' where user_id = $1", [me])).rejects.toThrow();
  });

  test("one row per token, Expo tokens only, ios or android", async () => {
    const me = await createUser(db);
    await register(me, token("dup"));
    await expect(register(me, token("dup"))).rejects.toThrow();
    await expect(register(me, "https://evil.example/push")).rejects.toThrow();
    await expect(register(me, `ExponentPushToken[${"x".repeat(300)}]`)).rejects.toThrow();
    await expect(register(me, token("web"), "web")).rejects.toThrow();
  });

  test("deleting the account removes its installs", async () => {
    const me = await createUser(db);
    await register(me, token("gone"));
    await db.query("delete from auth.users where id = $1", [me]);
    expect((await db.query("select 1 from push_tokens where token = $1", [token("gone")])).rows).toEqual([]);
  });
});
