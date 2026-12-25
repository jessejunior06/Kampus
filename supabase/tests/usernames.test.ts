// Usernames and people search (migration 20, CLAUDE.md §5 "Additions — usernames").
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { asUser, createDb, createUser } from "./db";

let db: PGlite;

const setUsername = (uid: string, target: string, username: string | null) =>
  asUser(db, uid, "update profiles set username = $2 where id = $1 returning id", [target, username]);

const row = async (id: string) =>
  (await db.query<{ username: string | null; username_changed_at: Date | null }>(
    "select username, username_changed_at from profiles where id = $1", [id],
  )).rows[0];

/** Pretends the last username change happened `days` ago (as the database, not a user). */
const ageChange = (id: string, days: number) =>
  db.query("update profiles set username_changed_at = now() - make_interval(days => $2) where id = $1", [id, days]);

beforeAll(async () => {
  db = await createDb();
}, 60_000);

describe("profiles.username", () => {
  test("a student without one can pick a username, and the database stamps the time", async () => {
    const me = await createUser(db);
    await setUsername(me, me, "ama.k");
    const r = await row(me);
    expect(r.username).toBe("ama.k");
    expect(r.username_changed_at).not.toBeNull();
  });

  test("usernames are unique", async () => {
    const a = await createUser(db);
    const b = await createUser(db);
    await setUsername(a, a, "kofi_1");
    await expect(setUsername(b, b, "kofi_1")).rejects.toThrow(/profiles_username_idx/);
  });

  test("format: 3–20 characters, lowercase letters, digits, dot and underscore", async () => {
    const me = await createUser(db);
    for (const bad of ["ab", "a".repeat(21), "Ama", "ama k", "ama-k", ".ama", "ama.", "_ama", "ama_", "am..a", "amá"]) {
      await expect(setUsername(me, me, bad), bad).rejects.toThrow(/profiles_username_ok/);
    }
    await setUsername(me, me, "a".repeat(20));
    expect((await row(me)).username).toBe("a".repeat(20));
  });

  test("no phone numbers or contact links", async () => {
    const me = await createUser(db);
    for (const bad of ["0201234567", "ama233201234567", "wa.me", "t.me"]) {
      await expect(setUsername(me, me, bad), bad).rejects.toThrow(/profiles_username_ok/);
    }
  });

  test("reserved names are refused", async () => {
    const me = await createUser(db);
    for (const bad of ["admin", "kampus", "slydthru", "slydethru", "slidethru", "support", "settings", "api"]) {
      await expect(setUsername(me, me, bad), bad).rejects.toThrow(/profiles_username_ok/);
    }
  });

  test("can be changed at most once every 30 days", async () => {
    const me = await createUser(db);
    await setUsername(me, me, "first.name");
    await expect(setUsername(me, me, "second.name")).rejects.toThrow(/once every 30 days/);
    await ageChange(me, 31);
    await setUsername(me, me, "second.name");
    expect((await row(me)).username).toBe("second.name");
  });

  test("can't be removed once set", async () => {
    const me = await createUser(db);
    await setUsername(me, me, "keep.me");
    await ageChange(me, 31);
    await expect(setUsername(me, me, null)).rejects.toThrow(/can't be removed/);
  });

  test("a user can't set username_changed_at themselves", async () => {
    const me = await createUser(db);
    await setUsername(me, me, "clock.test");
    await asUser(db, me, "update profiles set username_changed_at = now() - interval '60 days' where id = $1", [me]);
    await expect(setUsername(me, me, "clock.test2")).rejects.toThrow(/once every 30 days/);
  });

  test("saving other fields doesn't count as a username change", async () => {
    const me = await createUser(db);
    await setUsername(me, me, "bio.saver");
    await ageChange(me, 31);
    await asUser(db, me, "update profiles set bio = 'Level 200' where id = $1", [me]);
    await setUsername(me, me, "bio.saver2");
    expect((await row(me)).username).toBe("bio.saver2");
  });

  test("can't set someone else's username (RLS)", async () => {
    const me = await createUser(db);
    const other = await createUser(db);
    expect(await setUsername(me, other, "stolen")).toEqual([]);
    expect((await row(other)).username).toBeNull();
  });

  test("a new profile can be created with a username (onboarding)", async () => {
    const id = randomUUID();
    await db.query("insert into auth.users (id) values ($1)", [id]);
    await db.query("insert into profiles (id, display_name, username) values ($1, 'Esi', 'esi.m')", [id]);
    const r = await row(id);
    expect(r.username).toBe("esi.m");
    expect(r.username_changed_at).not.toBeNull();
  });
});

describe("search_people", () => {
  let viewer: string;
  const people: Record<string, string> = {};

  const search = async (q: string, offset = 0, limit = 20) =>
    (await asUser<{ id: string }>(db, viewer, "select id from search_people($1, $2, $3)", [q, offset, limit]))
      .map((r) => Object.entries(people).find(([, id]) => id === r.id)?.[0] ?? r.id);

  async function person(key: string, displayName: string, username: string | null, status = "active") {
    const id = await createUser(db);
    await db.query("update profiles set display_name = $2, username = $3, status = $4 where id = $1",
      [id, displayName, username, status]);
    people[key] = id;
    return id;
  }

  beforeAll(async () => {
    db = await createDb(); // its own database, so the usernames made above don't show up
    viewer = await person("viewer", "Viewer Person", "viewer.me");
    await person("ama", "Ama Mensah", "ama");
    await person("amaprints", "Ama Prints", "ama.prints");
    await person("kwame", "Kwame Ama Boateng", "kb_99");
    await person("legacy", "Yaw Legacy", null);
    await person("suspended", "Ama Suspended", "ama.sus", "suspended");
    const blocker = await person("blocker", "Ama Blocker", "ama.blocker");
    const blocked = await person("blocked", "Ama Blocked", "ama.blocked");
    await db.query("insert into blocks (blocker_id, blocked_id) values ($1, $2), ($3, $4)",
      [blocker, viewer, viewer, blocked]);
  }, 60_000);

  test("finds by username prefix, with an exact match first", async () => {
    expect(await search("ama")).toEqual(["ama", "amaprints", "kwame"]);
  });

  test("a leading @ means the same thing and is case-insensitive", async () => {
    expect(await search("@AMA.P")).toEqual(["amaprints"]);
  });

  test("finds by every word of the display name", async () => {
    expect(await search("kwame boateng")).toEqual(["kwame"]);
    expect(await search("yaw")).toEqual(["legacy"]);
  });

  test("never shows yourself, inactive accounts, or anyone blocked either way", async () => {
    expect(await search("viewer")).toEqual([]);
    const found = await search("ama");
    for (const hidden of ["suspended", "blocker", "blocked"]) expect(found).not.toContain(hidden);
  });

  test("wildcards in the query are matched literally", async () => {
    expect(await search("%")).toEqual([]);
    expect(await search("kb_")).toEqual(["kwame"]);
    expect(await search("k__")).toEqual([]);
  });

  test("an empty query finds nobody", async () => {
    expect(await search("  ")).toEqual([]);
    expect(await search("@")).toEqual([]);
  });

  test("pages with offset and limit", async () => {
    expect(await search("ama", 0, 2)).toEqual(["ama", "amaprints"]);
    expect(await search("ama", 2, 2)).toEqual(["kwame"]);
  });

  test("logged-out visitors can't call it", async () => {
    await expect(asUser(db, null, "select * from search_people('ama', 0, 20)")).rejects.toThrow(/permission denied/);
  });
});
