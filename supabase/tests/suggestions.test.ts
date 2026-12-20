// People you may know (migration 22): 3+ mutual friends first, then your campus.
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createUser } from "./db";

let db: PGlite;
let knust: string;
let ug: string;

type Suggestion = { id: string; mutuals: number; campus_name: string | null };

const suggest = (me: string, limit = 20) =>
  asUser<Suggestion>(db, me, "select id, mutuals, campus_name from suggest_people($1)", [limit]);

/** A user on a campus, seeded as superuser. */
async function person(campus: string | null = null) {
  const id = await createUser(db);
  await db.query("update profiles set campus_id = $2 where id = $1", [id, campus]);
  return id;
}

/** Adds both ways, as the database (seeding, not the API). */
async function befriend(a: string, b: string) {
  await db.query("insert into connections (from_user_id, to_user_id) values ($1, $2), ($2, $1)", [a, b]);
}

beforeAll(async () => {
  db = await createDb();
  knust = (await db.query<{ id: string }>("insert into campuses (name) values ('KNUST s') returning id")).rows[0].id;
  ug = (await db.query<{ id: string }>("insert into campuses (name) values ('UG s') returning id")).rows[0].id;
}, 60_000);

describe("suggest_people", () => {
  test("people with 3+ mutual friends come first, most mutuals first, then your campus", async () => {
    const me = await person(knust);
    const friends = [await person(ug), await person(ug), await person(ug), await person(ug)];
    for (const f of friends) await befriend(me, f);
    const four = await person(ug);
    for (const f of friends) await befriend(four, f);
    const three = await person(ug);
    for (const f of friends.slice(0, 3)) await befriend(three, f);
    const two = await person(ug);
    for (const f of friends.slice(0, 2)) await befriend(two, f);
    const classmate = await person(knust);

    const rows = await suggest(me);
    expect(rows.map((r) => r.id)).toEqual([four, three, classmate]);
    expect(rows.map((r) => r.mutuals)).toEqual([4, 3, 0]);
    expect(rows[2].campus_name).toBe("KNUST s");
  });

  test("a one-way add doesn't count as a mutual friend", async () => {
    const me = await person(null);
    const friends = [await person(), await person(), await person()];
    for (const f of friends) await befriend(me, f);
    const fan = await person();
    // fan added all three, none added back: not friends, so no mutuals.
    for (const f of friends) await db.query("insert into connections (from_user_id, to_user_id) values ($1, $2)", [fan, f]);
    expect((await suggest(me)).map((r) => r.id)).not.toContain(fan);
  });

  test("leaves out you, people you added, people who added you, inactive and blocked accounts", async () => {
    const me = await person(ug);
    const added = await person(ug);
    const addedMe = await person(ug);
    const suspended = await person(ug);
    const blocker = await person(ug);
    const blocked = await person(ug);
    const fine = await person(ug);
    await db.query("insert into connections (from_user_id, to_user_id) values ($1, $2), ($3, $1)", [me, added, addedMe]);
    await db.query("update profiles set status = 'suspended' where id = $1", [suspended]);
    await db.query("insert into blocks (blocker_id, blocked_id) values ($1, $2), ($2, $3)", [blocker, me, blocked]);

    const ids = (await suggest(me, 100)).map((r) => r.id);
    expect(ids).toContain(fine);
    for (const hidden of [me, added, addedMe, suspended, blocker, blocked]) expect(ids).not.toContain(hidden);
  });

  test("no campus and no mutuals means no suggestions", async () => {
    const me = await person(null);
    await person(null);
    expect(await suggest(me)).toEqual([]);
  });

  test("returns only public profile fields", async () => {
    const me = await person(knust);
    await person(knust);
    const [row] = await asUser<Record<string, unknown>>(db, me, "select * from suggest_people(5)");
    expect(Object.keys(row).sort()).toEqual(["avatar_path", "campus_name", "display_name", "id", "mutuals", "username"]);
  });

  test("logged-out visitors can't call it", async () => {
    await expect(asUser(db, null, "select * from suggest_people(5)")).rejects.toThrow(/permission denied/);
  });
});
