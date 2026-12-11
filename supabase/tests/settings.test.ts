// /profile/settings at the database level (migration 17): account deletion with a
// 30-day grace, the device list, and two-factor enforced for everyone who turns it on.
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asSession, asUser, createDb, createPost, createUser } from "./db";

let db: PGlite;

beforeAll(async () => {
  db = await createDb();
}, 60_000);

/** What the API does with the service role: hide the account, remember its status. */
async function markDeleted(uid: string, daysAgo = 0) {
  await db.query(
    `update profiles set status_before_deletion = status, status = 'deleted',
       deletion_requested_at = now() - make_interval(days => $2) where id = $1`,
    [uid, daysAgo],
  );
}

describe("account deletion", () => {
  test("students can't change their own status or deletion fields directly", async () => {
    const me = await createUser(db);
    for (const sql of [
      "update profiles set status = 'deleted' where id = $1",
      "update profiles set deletion_requested_at = now() where id = $1",
      "update profiles set status_before_deletion = 'active' where id = $1",
    ]) {
      await expect(asUser(db, me, sql, [me])).rejects.toThrow(/account deletion goes through settings/);
    }
  });

  test("a deleting account's posts disappear for others but not for them", async () => {
    const seller = await createUser(db, { tier: 1 });
    const viewer = await createUser(db);
    const post = await createPost(db, seller);
    await markDeleted(seller);
    expect(await asUser(db, viewer, "select id from posts where id = $1", [post])).toEqual([]);
    expect(await asUser(db, seller, "select id from posts where id = $1", [post])).toHaveLength(1);
  });

  test("the daily purge removes accounts after 30 days and queues their files", async () => {
    const old = await createUser(db, { tier: 1 });
    const recent = await createUser(db);
    await db.query(
      `insert into posts (author_id, title, category, media)
       values ($1, 'Lamp', 'Tech', '[{"bucket":"post-media","path":"u/lamp.jpg"}]')`,
      [old],
    );
    await markDeleted(old, 31);
    await markDeleted(recent, 5);

    await db.query("select private.purge_deleted_accounts()");

    const left = await db.query("select id from profiles where id = any($1)", [[old, recent]]);
    expect(left.rows).toEqual([{ id: recent }]);
    const queued = await db.query("select bucket, path from storage_deletions where path = 'u/lamp.jpg'");
    expect(queued.rows).toEqual([{ bucket: "post-media", path: "u/lamp.jpg" }]);
  });

  test("accounts under a legal hold are not purged", async () => {
    const held = await createUser(db);
    await db.query(
      `insert into reports (target_type, target_id, reason, legal_hold) values ('user', $1, 'other', true)`,
      [held],
    );
    await markDeleted(held, 40);
    await db.query("select private.purge_deleted_accounts()");
    expect((await db.query("select id from profiles where id = $1", [held])).rows).toHaveLength(1);
  });

  test("students can't run the purge themselves", async () => {
    const me = await createUser(db);
    await expect(asUser(db, me, "select private.purge_deleted_accounts()")).rejects.toThrow(/permission denied/);
  });
});

describe("active sessions", () => {
  test("lists only your own sessions and marks the current one", async () => {
    const me = await createUser(db);
    const other = await createUser(db);
    const [{ id: current }] = (await db.query<{ id: string }>(
      "insert into auth.sessions (user_id, user_agent) values ($1, 'Phone') returning id", [me])).rows;
    await db.query("insert into auth.sessions (user_id, user_agent) values ($1, 'Laptop'), ($2, 'Theirs')", [me, other]);

    const rows = await asSession<{ user_agent: string; is_current: boolean }>(
      db, { uid: me, sessionId: current }, "select user_agent, is_current from list_my_sessions() order by user_agent");
    expect(rows).toEqual([{ user_agent: "Laptop", is_current: false }, { user_agent: "Phone", is_current: true }]);
  });

  test("can end your other sessions, but not the current one or someone else's", async () => {
    const me = await createUser(db);
    const other = await createUser(db);
    const ids = (await db.query<{ id: string }>(
      "insert into auth.sessions (user_id) values ($1), ($1), ($2) returning id", [me, other])).rows.map((r) => r.id);
    const [current, laptop, theirs] = ids;
    const revoke = (target: string) => asSession<{ revoke_my_session: boolean }>(
      db, { uid: me, sessionId: current }, "select revoke_my_session($1)", [target]);

    expect((await revoke(laptop))[0].revoke_my_session).toBe(true);
    expect((await revoke(current))[0].revoke_my_session).toBe(false);
    expect((await revoke(theirs))[0].revoke_my_session).toBe(false);
    const left = await db.query<{ id: string }>("select id from auth.sessions where id = any($1) order by id", [ids]);
    expect(left.rows.map((r) => r.id).sort()).toEqual([current, theirs].sort());
  });
});

describe("two-factor", () => {
  test("with no authenticator, a normal session reads as before", async () => {
    const me = await createUser(db);
    expect(await asSession(db, { uid: me }, "select id from profiles where id = $1", [me])).toHaveLength(1);
  });

  test("with an authenticator, every table refuses the session until the code is checked", async () => {
    const me = await createUser(db, { tier: 1 });
    const post = await createPost(db, me);
    await db.query("insert into auth.mfa_factors (user_id, status) values ($1, 'verified')", [me]);

    expect(await asSession(db, { uid: me, aal: "aal1" }, "select id from profiles where id = $1", [me])).toEqual([]);
    expect(await asSession(db, { uid: me, aal: "aal1" }, "select id from posts where id = $1", [post])).toEqual([]);
    expect(await asSession(db, { uid: me, aal: "aal2" }, "select id from posts where id = $1", [post])).toHaveLength(1);
  });

  test("an unfinished authenticator setup doesn't lock anyone out", async () => {
    const me = await createUser(db);
    await db.query("insert into auth.mfa_factors (user_id, status) values ($1, 'unverified')", [me]);
    expect(await asSession(db, { uid: me, aal: "aal1" }, "select id from profiles where id = $1", [me])).toHaveLength(1);
  });
});
