// "Looking for" requests (migration 27): kind = 'wanted' posts.
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createPost, createUser } from "./db";

let db: PGlite;

const INSERT = `insert into posts (author_id, title, category, kind, price_ghs)
                values ($1, 'Need a scientific calculator', 'Tech', $2, 100) returning id`;
const post = (uid: string, kind = "wanted") => asUser<{ id: string }>(db, uid, INSERT, [uid, kind]);
const wantedPage = async (uid: string, campus: string | null = null) =>
  (await asUser<{ id: string }>(db, uid, "select id from wanted_page($1, 0, 50)", [campus])).map((r) => r.id);

beforeAll(async () => {
  db = await createDb();
}, 60_000);

describe("posting a request", () => {
  test("any student past the 24h wait can post one, no student ID needed", async () => {
    const me = await createUser(db, { tier: 0, cooldownPassed: true });
    const [row] = await post(me);
    const { rows } = await db.query<{ kind: string }>("select kind from posts where id = $1", [row.id]);
    expect(rows[0].kind).toBe("wanted");
  });

  test("brand-new accounts wait 24 hours first", async () => {
    const me = await createUser(db, { tier: 0 });
    await expect(post(me)).rejects.toThrow(/row-level security/);
  });

  test("selling still needs a confirmed student ID", async () => {
    const me = await createUser(db, { tier: 0, cooldownPassed: true });
    await expect(post(me, "offer")).rejects.toThrow(/row-level security/);
  });

  test("3 requests a day, counted apart from items for sale", async () => {
    const me = await createUser(db, { tier: 1, cooldownPassed: true });
    for (let i = 0; i < 3; i++) await post(me, "offer");
    for (let i = 0; i < 3; i++) await post(me);
    await expect(post(me)).rejects.toThrow(/post limit reached/);
    await expect(post(me, "offer")).rejects.toThrow(/post limit reached/);
  });

  test("a post can't switch between selling and asking", async () => {
    const me = await createUser(db, { tier: 1, cooldownPassed: true });
    const [row] = await post(me);
    await expect(asUser(db, me, "update posts set kind = 'offer' where id = $1", [row.id])).rejects.toThrow(/kind can't change/);
  });

  test("only the two kinds exist", async () => {
    const me = await createUser(db, { tier: 1, cooldownPassed: true });
    await expect(post(me, "swap")).rejects.toThrow();
  });
});

describe("where requests show", () => {
  test("never in Home or Explore; in wanted_page, newest first; found ones drop out", async () => {
    const viewer = await createUser(db);
    const [a, b] = [await createUser(db, { cooldownPassed: true }), await createUser(db, { cooldownPassed: true })];
    const [older] = await post(a);
    await db.query("update posts set created_at = now() - interval '1 hour' where id = $1", [older.id]);
    const [newer] = await post(b);
    const seller = await createUser(db, { tier: 1 });
    const forSale = await createPost(db, seller);

    expect(await wantedPage(viewer)).toEqual(expect.arrayContaining([newer.id, older.id]));
    const ids = await wantedPage(viewer);
    expect(ids.indexOf(newer.id)).toBeLessThan(ids.indexOf(older.id));
    expect(ids).not.toContain(forSale);

    for (const mode of ["fresh", "popular", "near", "friends"]) {
      const feed = (await asUser<{ id: string }>(db, viewer, "select id from feed_page($1, 0, 100)", [mode])).map((r) => r.id);
      expect(feed).not.toContain(newer.id);
    }
    const explore = (await asUser<{ id: string }>(db, viewer, "select id from explore_page(null, null, null, 0, 50)")).map((r) => r.id);
    expect(explore).not.toContain(newer.id);
    expect(explore).toContain(forSale);

    await db.query("update posts set sale_state = 'sold' where id = $1", [newer.id]);
    expect(await wantedPage(viewer)).not.toContain(newer.id);
  });

  test("filters by campus", async () => {
    const campus = (await db.query<{ id: string }>("insert into campuses (name) values ('Wanted U') returning id")).rows[0].id;
    const viewer = await createUser(db);
    const here = await createUser(db, { cooldownPassed: true });
    const [mine] = await post(here);
    await db.query("update posts set campus_id = $2 where id = $1", [mine.id, campus]);
    const elsewhere = await createUser(db, { cooldownPassed: true });
    const [other] = await post(elsewhere);
    const ids = await wantedPage(viewer, campus);
    expect(ids).toContain(mine.id);
    expect(ids).not.toContain(other.id);
  });

  test("blocked people's requests stay hidden", async () => {
    const viewer = await createUser(db);
    const asker = await createUser(db, { cooldownPassed: true });
    const [row] = await post(asker);
    await db.query("insert into blocks (blocker_id, blocked_id) values ($1, $2)", [asker, viewer]);
    expect(await wantedPage(viewer)).not.toContain(row.id);
  });

  test("logged-out visitors can't read them", async () => {
    await expect(asUser(db, null, "select id from wanted_page(null, 0, 5)")).rejects.toThrow(/permission denied/);
  });
});
