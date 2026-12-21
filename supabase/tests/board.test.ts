// Campus noticeboard and lost and found (migration 31).
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createUser } from "./db";

let db: PGlite;
let campus: string;

const insertBoard = (uid: string, kind: string, title = "Blue Casio calculator", extra: { campus?: string | null; price?: number | null } = {}) =>
  asUser<{ id: string }>(db, uid,
    "insert into posts (author_id, title, category, kind, campus_id, price_ghs) values ($1, $2, 'Other', $3, $4, $5) returning id",
    [uid, title, kind, extra.campus ?? null, extra.price ?? null]);

const page = (uid: string, kind: string | null = null, campusId: string | null = null) =>
  asUser<{ id: string }>(db, uid, "select id from board_page($1, $2)", [kind, campusId]);

beforeAll(async () => {
  db = await createDb();
  campus = (await db.query<{ id: string }>("insert into campuses (name) values ('Board U') returning id")).rows[0].id;
}, 60_000);

describe("posting", () => {
  test("anyone past the 24h wait can post lost, found and notices; no price", async () => {
    const me = await createUser(db, { cooldownPassed: true });
    for (const kind of ["lost", "found", "notice"]) await insertBoard(me, kind);
    const fresh = await createUser(db);
    await expect(insertBoard(fresh, "lost")).rejects.toThrow(/row-level security/);
    const other = await createUser(db, { cooldownPassed: true });
    await expect(insertBoard(other, "found", "Wallet", { price: 50 })).rejects.toThrow(/price/);
  });

  test("3 board posts a day in total, apart from selling and requests", async () => {
    const me = await createUser(db, { tier: 1, cooldownPassed: true });
    await insertBoard(me, "lost");
    await insertBoard(me, "found");
    await insertBoard(me, "notice");
    await expect(insertBoard(me, "lost")).rejects.toThrow(/post limit/);
    await asUser(db, me, "insert into posts (author_id, title, category) values ($1, 'Lamp', 'Tech')", [me]);
  });

  test("a board post can't become something else", async () => {
    const me = await createUser(db, { cooldownPassed: true });
    const [p] = await insertBoard(me, "lost");
    await expect(asUser(db, me, "update posts set kind = 'offer' where id = $1", [p.id])).rejects.toThrow(/kind/);
  });
});

describe("handovers", () => {
  test("board posts can't have a handover, so returns never add to reputation", async () => {
    const author = await createUser(db, { cooldownPassed: true });
    const other = await createUser(db, { cooldownPassed: true });
    const [p] = await insertBoard(author, "found", "Phone charger");
    await db.query("insert into message_requests (from_user_id, to_user_id, post_id, status) values ($1, $2, $3, 'accepted')",
      [other, author, p.id]);
    await expect(asUser(db, other, "select create_handover($1, $2, $3)", [p.id, "a".repeat(64), "b".repeat(64)]))
      .rejects.toThrow(/board posts/);
  });
});

describe("board_page", () => {
  test("open posts from the last 14 days, by kind and campus; never in Home or Explore", async () => {
    const author = await createUser(db, { cooldownPassed: true });
    const viewer = await createUser(db);
    const [lost] = await insertBoard(author, "lost", "Keys", { campus });
    const [found] = await insertBoard(author, "found", "Umbrella");
    const [old] = await insertBoard(author, "notice", "Old event");
    await db.query("update posts set created_at = now() - interval '15 days' where id = $1", [old.id]);

    const all = (await page(viewer)).map((r) => r.id);
    expect(all).toEqual(expect.arrayContaining([lost.id, found.id]));
    expect(all).not.toContain(old.id);
    expect((await page(viewer, "lost")).map((r) => r.id)).toContain(lost.id);
    expect((await page(viewer, "lost")).map((r) => r.id)).not.toContain(found.id);
    expect((await page(viewer, null, campus)).map((r) => r.id)).toEqual([lost.id]);

    const feed = (await asUser<{ id: string }>(db, viewer, "select id from feed_page('fresh')")).map((r) => r.id);
    const explore = (await asUser<{ id: string }>(db, viewer, "select id from explore_page('', null, null)")).map((r) => r.id);
    expect(feed).not.toContain(lost.id);
    expect(explore).not.toContain(lost.id);
  });

  test("closed posts and blocked people leave the board; unknown kinds are refused", async () => {
    const author = await createUser(db, { cooldownPassed: true });
    const viewer = await createUser(db);
    const [p] = await insertBoard(author, "found", "Water bottle");
    await asUser(db, author, "update posts set sale_state = 'sold' where id = $1", [p.id]);
    expect((await page(viewer)).map((r) => r.id)).not.toContain(p.id);

    const [q] = await insertBoard(author, "notice", "Study group");
    await db.query("insert into blocks (blocker_id, blocked_id) values ($1, $2)", [viewer, author]);
    expect((await page(viewer)).map((r) => r.id)).not.toContain(q.id);
    await expect(page(viewer, "offer")).rejects.toThrow(/board kind/);
  });
});
