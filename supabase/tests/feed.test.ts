import { beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createPost, createUser } from "./db";

type Row = { id: string; like_count: number };

let db: PGlite;
let viewer: string;
let knust: string;
let ug: string;

async function campus(name: string) {
  const res = await db.query<{ id: string }>("insert into campuses (name) values ($1) returning id", [name]);
  return res.rows[0].id;
}
async function post(author: string, opts: { campus?: string; hoursAgo?: number; status?: string } = {}) {
  const id = await createPost(db, author, opts.status ?? "published");
  await db.query("update posts set campus_id = $2, created_at = now() - make_interval(hours => $3) where id = $1", [
    id, opts.campus ?? knust, opts.hoursAgo ?? 0,
  ]);
  return id;
}
async function like(postId: string, daysAgo = 0) {
  const user = await createUser(db);
  await db.query("insert into post_likes (post_id, user_id, created_at) values ($1, $2, now() - make_interval(days => $3))", [
    postId, user, daysAgo,
  ]);
}
const feed = (mode: string, offset = 0, limit = 20, uid: string | null = viewer) =>
  asUser<Row>(db, uid, "select id, like_count::int as like_count from feed_page($1, $2, $3)", [mode, offset, limit]);
const ids = (rows: Row[]) => rows.map((r) => r.id);

beforeEach(async () => {
  db = await createDb();
  knust = await campus("KNUST");
  ug = await campus("University of Ghana");
  viewer = await createUser(db);
  await db.query("update profiles set campus_id = $2 where id = $1", [viewer, knust]);
}, 60_000);

describe("feed_page", () => {
  test("fresh: newest first, published only", async () => {
    const seller = await createUser(db, { tier: 1 });
    const older = await post(seller, { hoursAgo: 5 });
    const newer = await post(seller, { hoursAgo: 1 });
    await post(seller, { status: "hidden" });
    await post(viewer, { status: "hidden" }); // own hidden posts stay out of the feed too
    expect(ids(await feed("fresh"))).toEqual([newer, older]);
  });

  test("hides posts from people the viewer blocked, or who blocked the viewer", async () => {
    const blocked = await createUser(db, { tier: 1 });
    const blocker = await createUser(db, { tier: 1 });
    const fine = await createUser(db, { tier: 1 });
    await post(blocked);
    await post(blocker);
    const visible = await post(fine);
    await db.query("insert into blocks (blocker_id, blocked_id) values ($1, $2), ($3, $1)", [viewer, blocked, blocker]);
    expect(ids(await feed("fresh"))).toEqual([visible]);
  });

  test("popular: most likes in the last 7 days, ties broken by newest", async () => {
    const seller = await createUser(db, { tier: 1 });
    const oldFavourite = await post(seller, { hoursAgo: 300 });
    const hot = await post(seller, { hoursAgo: 48 });
    const quietNew = await post(seller, { hoursAgo: 1 });
    const quietOld = await post(seller, { hoursAgo: 2 });
    for (let i = 0; i < 5; i++) await like(oldFavourite, 10); // likes older than 7 days don't count
    await like(hot);
    await like(hot);
    const rows = await feed("popular");
    expect(ids(rows)).toEqual([hot, quietNew, quietOld, oldFavourite]);
    expect(rows.find((r) => r.id === oldFavourite)?.like_count).toBe(5); // the count shown is all-time
  });

  test("near me: only posts for the viewer's campus", async () => {
    const seller = await createUser(db, { tier: 1 });
    const here = await post(seller, { campus: knust });
    await post(seller, { campus: ug });
    expect(ids(await feed("near"))).toEqual([here]);
  });

  test("pages with offset and caps the page size at 50", async () => {
    const posts: string[] = [];
    for (let h = 0; h < 55; h++) {
      const seller = await createUser(db, { tier: 1 }); // one post each: the 3/day trigger applies
      posts.push(await post(seller, { hoursAgo: h }));
    }
    expect(ids(await feed("fresh", 0, 2))).toEqual(posts.slice(0, 2));
    expect(ids(await feed("fresh", 2, 2))).toEqual(posts.slice(2, 4));
    expect(await feed("fresh", 0, 500)).toHaveLength(50);
  });

  test("rejects an unknown mode", async () => {
    await expect(feed("everything")).rejects.toThrow(/unknown feed mode/);
  });

  test("logged-out visitors can't call it", async () => {
    await expect(feed("fresh", 0, 20, null)).rejects.toThrow(/permission denied/);
  });
});
