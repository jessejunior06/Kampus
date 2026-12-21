// Saved-search alerts and price-drop alerts (migration 30).
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createUser } from "./db";

let db: PGlite;
let campus: string;
let otherCampus: string;

const createAlert = (uid: string, keywords: string[], category: string | null = null, campusId: string | null = null) =>
  asUser<{ create_search_alert: string }>(db, uid, "select create_search_alert($1, $2, $3)", [keywords, category, campusId]);

/** A post by a fresh seller (3 posts a day each), inserted as that seller. */
async function post(fields: { title: string; category?: string; campus?: string | null; body?: string; price?: number | null }) {
  const seller = await createUser(db, { tier: 1 });
  const [row] = await asUser<{ id: string }>(db, seller,
    `insert into posts (author_id, title, body, category, campus_id, price_ghs) values ($1, $2, $3, $4, $5, $6) returning id`,
    [seller, fields.title, fields.body ?? null, fields.category ?? "Tech", fields.campus ?? null, fields.price ?? null]);
  return { id: row.id, seller };
}

const alertsFor = async (uid: string) =>
  (await db.query<{ type: string; payload: Record<string, unknown> }>(
    "select type, payload from notifications where user_id = $1 and type in ('search_alert', 'price_drop') order by created_at", [uid])).rows;

beforeAll(async () => {
  db = await createDb();
  campus = (await db.query<{ id: string }>("insert into campuses (name) values ('Alert U') returning id")).rows[0].id;
  otherCampus = (await db.query<{ id: string }>("insert into campuses (name) values ('Other U') returning id")).rows[0].id;
}, 60_000);

describe("creating alerts", () => {
  test("keywords, category and campus, with a readable label", async () => {
    const me = await createUser(db);
    await createAlert(me, ["Colour", "printing"], "Printing", campus);
    const { rows } = await db.query<{ keywords: string[]; label: string }>("select keywords, label from search_alerts where user_id = $1", [me]);
    expect(rows[0]).toEqual({ keywords: ["colour", "printing"], label: "\"colour printing\" in Printing at Alert U" });
  });

  test("needs keywords or a category; at most 3 keywords; 5 alerts each; no repeats", async () => {
    const me = await createUser(db);
    await expect(createAlert(me, [])).rejects.toThrow(/keyword or a category/);
    await expect(createAlert(me, ["a", "b", "c", "d"])).rejects.toThrow(/3 keywords/);
    await expect(createAlert(me, ["<script>"])).rejects.toThrow(/keyword/);
    await expect(createAlert(me, [], "Weapons")).rejects.toThrow(/category/);
    await createAlert(me, ["lamp"]);
    await expect(createAlert(me, ["LAMP"])).rejects.toThrow(/already have/);
    for (const k of ["desk", "chair", "fan", "kettle"]) await createAlert(me, [k]);
    await expect(createAlert(me, ["iron"])).rejects.toThrow(/5 alerts/);
  });

  test("only your own are visible, and nobody writes the table directly", async () => {
    const me = await createUser(db);
    const other = await createUser(db);
    await createAlert(me, ["calculator"]);
    expect(await asUser(db, other, "select id from search_alerts")).toEqual([]);
    await expect(asUser(db, me,
      "insert into search_alerts (user_id, keywords, label) values ($1, '{x}', 'x')", [me])).rejects.toThrow(/permission denied/);
  });
});

describe("matching new posts", () => {
  test("a matching post sends one alert; more within 6 hours group into it", async () => {
    const me = await createUser(db);
    await createAlert(me, ["calculator"], "Tech", campus);
    const first = await post({ title: "Casio scientific calculator", campus });
    await post({ title: "Graphing calculator", body: "barely used", campus });
    const rows = await alertsFor(me);
    expect(rows).toHaveLength(1);
    expect(rows[0].payload).toMatchObject({ label: "\"calculator\" in Tech at Alert U", count: 2 });
    expect(rows[0].payload.post_id).not.toBe(first.id);
  });

  test("wrong category, campus or words don't match", async () => {
    const me = await createUser(db);
    await createAlert(me, ["calculator"], "Tech", campus);
    await post({ title: "Casio calculator", campus: otherCampus });
    await post({ title: "Casio calculator", category: "Other", campus });
    await post({ title: "Desk lamp", campus });
    expect(await alertsFor(me)).toEqual([]);
  });

  test("your own posts, blocked people, paused alerts and requests don't alert", async () => {
    const me = await createUser(db, { tier: 1 });
    await createAlert(me, ["kettle"]);
    await asUser(db, me, "insert into posts (author_id, title, category) values ($1, 'Kettle', 'Tech')", [me]);
    const blocked = await post({ title: "x" });
    await db.query("insert into blocks (blocker_id, blocked_id) values ($1, $2)", [me, blocked.seller]);
    await asUser(db, blocked.seller, "insert into posts (author_id, title, category) values ($1, 'Electric kettle', 'Tech')", [blocked.seller]);
    const asker = await createUser(db, { cooldownPassed: true });
    await asUser(db, asker, "insert into posts (author_id, title, category, kind) values ($1, 'Need a kettle', 'Tech', 'wanted')", [asker]);
    expect(await alertsFor(me)).toEqual([]);

    const paused = await createUser(db);
    await createAlert(paused, ["toaster"]);
    await db.query("update search_alerts set last_used_at = now() - interval '61 days' where user_id = $1", [paused]);
    await post({ title: "Toaster" });
    expect(await alertsFor(paused)).toEqual([]);
    await asUser(db, paused, "select resume_search_alerts()");
    await post({ title: "Another toaster" });
    expect(await alertsFor(paused)).toHaveLength(1);
  });

  test("reading notifications keeps alerts going", async () => {
    const me = await createUser(db);
    await createAlert(me, ["blender"]);
    await db.query("update search_alerts set last_used_at = now() - interval '30 days' where user_id = $1", [me]);
    await asUser(db, me, "select mark_notifications_read()");
    const { rows } = await db.query<{ fresh: boolean }>(
      "select last_used_at > now() - interval '1 minute' as fresh from search_alerts where user_id = $1", [me]);
    expect(rows[0].fresh).toBe(true);
  });
});

describe("price drops", () => {
  async function savedPost(price: number) {
    const p = await post({ title: "Desk lamp", price });
    const saver = await createUser(db);
    await asUser(db, saver, "insert into saved_posts (user_id, post_id) values ($1, $2)", [saver, p.id]);
    const lower = (newPrice: number) =>
      asUser(db, p.seller, "update posts set price_ghs = $2 where id = $1", [p.id, newPrice]);
    return { ...p, saver, lower };
  }

  test("people who saved it hear when it gets cheaper", async () => {
    const p = await savedPost(120);
    await p.lower(100);
    expect(await alertsFor(p.saver)).toEqual([
      { type: "price_drop", payload: expect.objectContaining({ post_id: p.id, old_price: 120, new_price: 100 }) },
    ]);
    expect(await alertsFor(p.seller)).toEqual([]);
  });

  test("raising the price and dropping it again doesn't alert unless it beats the lowest", async () => {
    const p = await savedPost(120);
    await p.lower(200);
    await p.lower(150);
    expect(await alertsFor(p.saver)).toEqual([]);
    await p.lower(110);
    expect((await alertsFor(p.saver))[0].payload).toMatchObject({ old_price: 120, new_price: 110 });
  });

  test("once a day per post, and never for sold posts", async () => {
    const p = await savedPost(120);
    await p.lower(100);
    await p.lower(90);
    expect(await alertsFor(p.saver)).toHaveLength(1);
    const sold = await savedPost(50);
    await asUser(db, sold.seller, "update posts set sale_state = 'sold' where id = $1", [sold.id]);
    await sold.lower(40);
    expect(await alertsFor(sold.saver)).toEqual([]);
  });

  test("sellers can't set the tracking columns themselves", async () => {
    const p = await savedPost(120);
    await asUser(db, p.seller, "update posts set lowest_price = 1, price_drop_notified_at = now() where id = $1", [p.id]);
    const { rows } = await db.query<{ lowest_price: string | null; price_drop_notified_at: string | null }>(
      "select lowest_price, price_drop_notified_at from posts where id = $1", [p.id]);
    expect(rows[0]).toEqual({ lowest_price: "120.00", price_drop_notified_at: null });
  });
});
