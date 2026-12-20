// Profile photos (migration 23): the server sets avatar_path; people can only remove theirs.
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createUser } from "./db";

let db: PGlite;

beforeAll(async () => {
  db = await createDb();
}, 60_000);

describe("avatar_path", () => {
  test("the avatars bucket is public, JPEG only, 2 MB", async () => {
    const { rows } = await db.query<{ public: boolean; size: number; allowed_mime_types: string[] }>(
      "select public, file_size_limit::int as size, allowed_mime_types from storage.buckets where id = 'avatars'");
    expect(rows[0]).toEqual({ public: true, size: 2097152, allowed_mime_types: ["image/jpeg"] });
  });

  test("people can't point their photo at a file themselves", async () => {
    const me = await createUser(db);
    await expect(asUser(db, me, "update profiles set avatar_path = $2 where id = $1", [me, `${me}/x.jpg`]))
      .rejects.toThrow(/photo changes go through the app/);
  });

  test("people can remove their own photo", async () => {
    const me = await createUser(db);
    await db.query("update profiles set avatar_path = $2 where id = $1", [me, `${me}/a.jpg`]);
    await asUser(db, me, "update profiles set avatar_path = null where id = $1", [me]);
    const { rows } = await db.query<{ avatar_path: string | null }>("select avatar_path from profiles where id = $1", [me]);
    expect(rows[0].avatar_path).toBeNull();
  });

  test("other profile edits still work while a photo is set", async () => {
    const me = await createUser(db);
    await db.query("update profiles set avatar_path = $2 where id = $1", [me, `${me}/a.jpg`]);
    await asUser(db, me, "update profiles set bio = 'Hi' where id = $1", [me]);
    const { rows } = await db.query<{ avatar_path: string }>("select avatar_path from profiles where id = $1", [me]);
    expect(rows[0].avatar_path).toBe(`${me}/a.jpg`);
  });
});

describe("lists carry the photo", () => {
  test("chat_list, added_me and suggest_people return avatar_path", async () => {
    const me = await createUser(db);
    const other = await createUser(db);
    await db.query("update profiles set avatar_path = $2 where id = $1", [other, `${other}/a.jpg`]);
    const campus = (await db.query<{ id: string }>("insert into campuses (name) values ('Avatar U') returning id")).rows[0].id;
    await db.query("update profiles set campus_id = $1 where id = any($2)", [campus, [me, other]]);
    await db.query("insert into connections (from_user_id, to_user_id) values ($1, $2)", [other, me]);
    const conv = (await db.query<{ id: string }>("insert into conversations default values returning id")).rows[0].id;
    await db.query("insert into conversation_members (conversation_id, user_id) values ($1, $2), ($1, $3)", [conv, me, other]);

    const [chat] = await asUser<{ other_avatar: string }>(db, me, "select other_avatar from chat_list()");
    const [added] = await asUser<{ avatar_path: string }>(db, me, "select avatar_path from added_me(10)");
    expect(chat.other_avatar).toBe(`${other}/a.jpg`);
    expect(added.avatar_path).toBe(`${other}/a.jpg`);

    const third = await createUser(db);
    await db.query("update profiles set campus_id = $1, avatar_path = $3 where id = $2", [campus, third, `${third}/b.jpg`]);
    const suggested = await asUser<{ id: string; avatar_path: string }>(db, me, "select id, avatar_path from suggest_people(10)");
    expect(suggested.find((s) => s.id === third)?.avatar_path).toBe(`${third}/b.jpg`);
  });
});
