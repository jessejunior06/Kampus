import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { asUser, createDb, createUser } from "./db";

let db: PGlite;
let viewer: string;
let seller: string;
let knust: string;
let ug: string;
const ids: Record<string, string> = {};

type Opts = { author?: string; category?: string; campus?: string; body?: string | null; status?: string; age?: number };

async function post(key: string, title: string, o: Opts = {}) {
  const { rows } = await db.query<{ id: string }>(
    `insert into posts (author_id, title, body, category, campus_id, status, created_at)
     values ($1, $2, $3, $4, $5, $6, now() - interval '2 days' - make_interval(mins => $7)) returning id`,
    [o.author ?? seller, title, o.body ?? null, o.category ?? "Tech", o.campus ?? knust, o.status ?? "published", o.age ?? 0],
  );
  ids[key] = rows[0].id;
}

const explore = async (q: string | null, category: string | null = null, campus: string | null = null, offset = 0, limit = 24) =>
  (await asUser<{ id: string }>(db, viewer, "select id from explore_page($1, $2, $3, $4, $5)", [q, category, campus, offset, limit]))
    .map((r) => Object.entries(ids).find(([, id]) => id === r.id)?.[0] ?? r.id);

beforeAll(async () => {
  db = await createDb();
  knust = (await db.query<{ id: string }>("insert into campuses (name) values ('KNUST test') returning id")).rows[0].id;
  ug = (await db.query<{ id: string }>("insert into campuses (name) values ('UG test') returning id")).rows[0].id;
  viewer = await createUser(db);
  seller = await createUser(db, { tier: 1 });
  await db.query("update profiles set display_name = 'Ama Prints' where id = $1", [seller]);
  const other = await createUser(db, { tier: 1 });

  await post("lamp", "Desk lamp, warm light", { age: 50 });
  await post("braids", "Braids, any style", { category: "Hair", campus: ug, age: 40 });
  await post("jollof", "Jollof on Fridays", { category: "Food", body: "Spicy, with chicken", age: 30 });
  await post("percent", "100% cotton shirt", { category: "Thrift", age: 20 });
  await post("hidden", "Desk lamp, hidden", { status: "hidden", age: 10 });
  await post("blocked", "Desk lamp from a blocked seller", { author: other, age: 5 });
  await db.query("insert into blocks (blocker_id, blocked_id) values ($1, $2)", [viewer, other]);
}, 60_000);

describe("explore_page", () => {
  test("no query lists everything visible, newest first", async () => {
    expect(await explore(null)).toEqual(["percent", "jollof", "braids", "lamp"]);
    expect(await explore("   ")).toEqual(["percent", "jollof", "braids", "lamp"]);
  });

  test("every word must match, in any order, any case", async () => {
    expect(await explore("LAMP desk")).toEqual(["lamp"]);
    expect(await explore("lamp jollof")).toEqual([]);
  });

  test("matches the description and the seller's name", async () => {
    expect(await explore("chicken")).toEqual(["jollof"]);
    expect(await explore("ama prints")).toEqual(["percent", "jollof", "braids", "lamp"]);
  });

  test("% and _ are plain characters, not wildcards", async () => {
    expect(await explore("100%")).toEqual(["percent"]);
    expect(await explore("%")).toEqual(["percent"]);
    expect(await explore("_")).toEqual([]);
  });

  test("filters by category and campus", async () => {
    expect(await explore(null, "Hair")).toEqual(["braids"]);
    expect(await explore(null, null, ug)).toEqual(["braids"]);
    expect(await explore("lamp", "Tech", knust)).toEqual(["lamp"]);
    expect(await explore(null, null, randomUUID())).toEqual([]);
  });

  test("never shows hidden posts or people blocked either way", async () => {
    expect(await explore("hidden")).toEqual([]);
    expect(await explore("blocked")).toEqual([]);
  });

  test("pages with offset and caps the page size at 50", async () => {
    expect(await explore(null, null, null, 2, 2)).toEqual(["braids", "lamp"]);
    const many = await asUser(db, viewer, "select id from explore_page(null, null, null, 0, 1000)");
    expect(many.length).toBeLessThanOrEqual(50);
  });

  test("signed-out visitors can't call it", async () => {
    await expect(asUser(db, null, "select id from explore_page(null, null, null, 0, 24)")).rejects.toThrow(/permission denied/);
  });
});
