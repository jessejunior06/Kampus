import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createPost, createUser } from "./db";

let db: PGlite;
let admin: string;
let seller: string;
let reporter: string;
let post: string;

/** Runs one statement as the server's service-role client. */
async function asService<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  await db.exec("begin");
  try {
    await db.exec("set local role service_role");
    const res = await db.query<T>(sql, params);
    await db.exec("commit");
    return res.rows;
  } catch (err) {
    await db.exec("rollback");
    throw err;
  }
}

async function fileReport(type: string, target: string, reason = "spam", by?: string) {
  const { rows } = await db.query<{ id: string }>(
    "insert into reports (reporter_id, target_type, target_id, reason) values ($1, $2, $3, $4) returning id",
    [by ?? reporter, type, target, reason]);
  return rows[0].id;
}

const moderate = (report: string, action: string, notes: string | null = "Checked the photos", by = admin) =>
  asService("select admin_moderate($1, $2, $3, $4)", [by, report, action, notes]);

const one = async <T>(sql: string, params: unknown[]) => (await db.query<T>(sql, params)).rows[0];

beforeAll(async () => {
  db = await createDb();
  admin = await createUser(db);
  await db.query("insert into admins (user_id) values ($1)", [admin]);
}, 60_000);

beforeEach(async () => {
  seller = await createUser(db, { tier: 1, cooldownPassed: true });
  reporter = await createUser(db);
  post = await createPost(db, seller);
});

describe("admins table", () => {
  test("nobody can read or add admins from the app", async () => {
    await expect(asUser(db, admin, "select * from admins")).rejects.toThrow(/permission denied/);
    await expect(asUser(db, reporter, "insert into admins (user_id) values ($1)", [reporter])).rejects.toThrow();
  });
});

describe("admin_moderate", () => {
  test("only the server (service role) can call it", async () => {
    const report = await fileReport("post", post);
    await expect(asUser(db, admin, "select admin_moderate($1, $2, 'hide', null)", [admin, report]))
      .rejects.toThrow(/permission denied/);
  });

  test("refuses anyone who isn't in the admins table", async () => {
    const report = await fileReport("post", post);
    await expect(moderate(report, "hide", null, reporter)).rejects.toThrow(/not an admin/);
  });

  test("hide: hides the post, closes the report, logs both tables", async () => {
    const report = await fileReport("post", post);
    await moderate(report, "hide");
    expect(await one("select status from posts where id = $1", [post])).toEqual({ status: "hidden" });
    expect(await one("select status, handled_by, resolution_notes from reports where id = $1", [report]))
      .toEqual({ status: "actioned", handled_by: admin, resolution_notes: "Checked the photos" });
    expect(await one("select admin_id, target_user_id, action from moderation_actions where report_id = $1", [report]))
      .toEqual({ admin_id: admin, target_user_id: seller, action: "hide" });
    expect(await one("select actor_id, actor_role, action, entity_type, entity_id from audit_log where entity_id = $1", [post]))
      .toEqual({ actor_id: admin, actor_role: "admin", action: "moderation.hide", entity_type: "post", entity_id: post });
  });

  test("restore: puts a wrongly hidden post back", async () => {
    await db.query("update posts set status = 'hidden', hidden_at = now() where id = $1", [post]);
    const report = await fileReport("post", post);
    await moderate(report, "restore");
    expect(await one("select status, hidden_at from posts where id = $1", [post])).toEqual({ status: "published", hidden_at: null });
  });

  test("hide works on comments and messages", async () => {
    const c = await one<{ id: string }>("insert into comments (post_id, author_id, body) values ($1, $2, 'x') returning id", [post, seller]);
    await moderate(await fileReport("comment", c.id), "hide");
    expect(await one("select status from comments where id = $1", [c.id])).toEqual({ status: "hidden" });

    const conv = await one<{ id: string }>("insert into conversations default values returning id", []);
    const m = await one<{ id: string }>("insert into messages (conversation_id, sender_id, body) values ($1, $2, 'x') returning id", [conv.id, seller]);
    await moderate(await fileReport("message", m.id), "hide");
    const msg = await one<{ deleted_at: string | null }>("select deleted_at from messages where id = $1", [m.id]);
    expect(msg.deleted_at).not.toBeNull();
  });

  test("warn: sends the person a notification", async () => {
    await moderate(await fileReport("post", post), "warn", "Use the right category.");
    expect(await one("select type, payload->>'notes' as notes from notifications where user_id = $1", [seller]))
      .toEqual({ type: "moderation_warning", notes: "Use the right category." });
  });

  test("mute: no messaging for 7 days", async () => {
    await moderate(await fileReport("user", seller, "harassment"), "mute");
    const { muted } = await one<{ muted: boolean }>(
      "select can_send_messages_after > now() + interval '6 days' as muted from profiles where id = $1", [seller]);
    expect(muted).toBe(true);
  });

  test("suspend, ban and reinstate change the account status", async () => {
    await moderate(await fileReport("user", seller), "suspend");
    expect(await one("select status from profiles where id = $1", [seller])).toEqual({ status: "suspended" });
    await moderate(await fileReport("post", post), "ban", "Sold fake phones");
    expect(await one("select status, banned_reason from profiles where id = $1", [seller]))
      .toEqual({ status: "banned", banned_reason: "Sold fake phones" });
    await moderate(await fileReport("user", seller, "other", await createUser(db)), "reinstate");
    expect(await one("select status, banned_reason, banned_at from profiles where id = $1", [seller]))
      .toEqual({ status: "active", banned_reason: null, banned_at: null });
  });

  test("dismiss: closes the report without touching anyone", async () => {
    const report = await fileReport("post", post);
    await moderate(report, "dismiss");
    expect(await one("select status from reports where id = $1", [report])).toEqual({ status: "dismissed" });
    expect(await one("select status from posts where id = $1", [post])).toEqual({ status: "published" });
  });

  test("refuses actions that don't fit the target, unknown actions and missing reports", async () => {
    await expect(moderate(await fileReport("user", seller), "hide")).rejects.toThrow(/can't hide a user/);
    await expect(moderate(await fileReport("post", post), "delete_everything")).rejects.toThrow(/unknown action/);
    await expect(moderate(crypto.randomUUID(), "dismiss")).rejects.toThrow(/report not found/);
  });

  test("an admin can't mute, suspend or ban themself", async () => {
    const report = await db.query<{ id: string }>(
      "insert into reports (reporter_id, target_type, target_id, reason) values ($1, 'user', $2, 'other') returning id",
      [reporter, admin]);
    await expect(moderate(report.rows[0].id, "ban")).rejects.toThrow(/yourself/);
  });
});
