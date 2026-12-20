// Sold / Reserved and editing posts (migration 24).
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createPost, createUser } from "./db";

let db: PGlite;
let viewer: string;
/** A post by a fresh seller each time: one seller would hit the 3-a-day limit. */
let seller: string;
async function newPost() {
  seller = await createUser(db, { tier: 1 });
  return createPost(db, seller);
}

const state = async (id: string) =>
  (await db.query<{ sale_state: string; edited_at: string | null }>("select sale_state, edited_at from posts where id = $1", [id])).rows[0];

beforeAll(async () => {
  db = await createDb();
  viewer = await createUser(db);
}, 60_000);

describe("sale_state", () => {
  test("new posts are available", async () => {
    const post = await newPost();
    expect((await state(post)).sale_state).toBe("available");
  });

  test("the author can mark a post reserved, sold, and available again", async () => {
    const post = await newPost();
    for (const s of ["reserved", "sold", "available"]) {
      await asUser(db, seller, "update posts set sale_state = $2 where id = $1", [post, s]);
      expect((await state(post)).sale_state).toBe(s);
    }
  });

  test("only the three states are allowed", async () => {
    const post = await newPost();
    await expect(asUser(db, seller, "update posts set sale_state = 'gone' where id = $1", [post])).rejects.toThrow(/check/);
  });

  test("other people can't change it", async () => {
    const post = await newPost();
    await asUser(db, viewer, "update posts set sale_state = 'sold' where id = $1", [post]);
    expect((await state(post)).sale_state).toBe("available");
  });

  test("sold posts leave the feed and explore, reserved ones stay", async () => {
    const sold = await newPost();
    const reserved = await newPost();
    await db.query("update posts set sale_state = 'sold' where id = $1", [sold]);
    await db.query("update posts set sale_state = 'reserved' where id = $1", [reserved]);
    for (const sql of ["select id from feed_page('fresh', 0, 50)", "select id from explore_page(null, null, null, 0, 50)"]) {
      const ids = (await asUser<{ id: string }>(db, viewer, sql)).map((r) => r.id);
      expect(ids).toContain(reserved);
      expect(ids).not.toContain(sold);
    }
  });

  test("a sold post can still be opened by its link", async () => {
    const post = await newPost();
    await db.query("update posts set sale_state = 'sold' where id = $1", [post]);
    expect(await asUser(db, viewer, "select id from posts where id = $1", [post])).toHaveLength(1);
  });
});

describe("editing", () => {
  test("editing the text sets edited_at; changing only the sale state doesn't", async () => {
    const post = await newPost();
    await asUser(db, seller, "update posts set sale_state = 'reserved' where id = $1", [post]);
    expect((await state(post)).edited_at).toBeNull();
    await asUser(db, seller, "update posts set title = 'Desk lamp, barely used', price_ghs = 40 where id = $1", [post]);
    expect((await state(post)).edited_at).not.toBeNull();
  });

  test("authors can't swap photos or move a post back to the top", async () => {
    const post = await newPost();
    await expect(asUser(db, seller, `update posts set media = '[{"bucket":"post-media","path":"x/0.jpg"}]' where id = $1`, [post]))
      .rejects.toThrow(/photos can't be changed/);
    await expect(asUser(db, seller, "update posts set created_at = now() + interval '1 day' where id = $1", [post]))
      .rejects.toThrow(/post date can't be changed/);
  });

  test("authors can't set edited_at themselves", async () => {
    const post = await newPost();
    await asUser(db, seller, "update posts set edited_at = '2020-01-01' where id = $1", [post]);
    expect((await state(post)).edited_at).toBeNull();
  });
});
