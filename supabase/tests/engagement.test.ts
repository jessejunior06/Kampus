import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createPost, createUser } from "./db";

let db: PGlite;
let seller: string;
let viewer: string;
let post: string;

/** An account older than the 24h link block. */
async function settledUser() {
  const id = await createUser(db, { cooldownPassed: true });
  await db.query("update profiles set created_at = now() - interval '2 days' where id = $1", [id]);
  return id;
}

const like = (uid: string, postId = post) =>
  asUser(db, uid, "insert into post_likes (post_id, user_id) values ($1, $2)", [postId, uid]);
const save = (uid: string, postId = post) =>
  asUser(db, uid, "insert into saved_posts (post_id, user_id) values ($1, $2)", [postId, uid]);
const comment = (uid: string, body: string, postId = post) =>
  asUser<{ id: string }>(db, uid, "insert into comments (post_id, author_id, body) values ($1, $2, $3) returning id", [postId, uid, body]);
const visibleComments = (uid: string) =>
  asUser<{ id: string }>(db, uid, "select id from comments where post_id = $1", [post]);

beforeAll(async () => { db = await createDb(); }, 60_000);

// Fresh people and a fresh post per test, so blocks and limits never leak between tests.
beforeEach(async () => {
  seller = await createUser(db, { tier: 1 });
  viewer = await settledUser();
  post = await createPost(db, seller);
});

describe("likes", () => {
  test("a viewer can like and unlike a post they can see", async () => {
    await like(viewer);
    const gone = await asUser(db, viewer, "delete from post_likes where post_id = $1 and user_id = $2 returning post_id", [post, viewer]);
    expect(gone).toHaveLength(1);
  });

  test("can't like a hidden post", async () => {
    const hidden = await createPost(db, seller, "hidden");
    await expect(like(viewer, hidden)).rejects.toThrow(/row-level security/);
  });

  test("can't like a post from someone who blocked you", async () => {
    await db.query("insert into blocks (blocker_id, blocked_id) values ($1, $2)", [seller, viewer]);
    await expect(like(viewer)).rejects.toThrow(/row-level security/);
  });

  test("can't like for someone else", async () => {
    const other = await settledUser();
    await expect(asUser(db, viewer, "insert into post_likes (post_id, user_id) values ($1, $2)", [post, other]))
      .rejects.toThrow(/row-level security/);
  });

  test("a suspended account can't like", async () => {
    await db.query("update profiles set status = 'suspended' where id = $1", [viewer]);
    await expect(like(viewer)).rejects.toThrow(/row-level security/);
  });
});

describe("saves", () => {
  test("saves are private to the saver", async () => {
    await save(viewer);
    const other = await settledUser();
    expect(await asUser(db, viewer, "select post_id from saved_posts")).toHaveLength(1);
    expect(await asUser(db, other, "select post_id from saved_posts")).toHaveLength(0);
  });

  test("can't save a hidden post", async () => {
    const hidden = await createPost(db, seller, "hidden");
    await expect(save(viewer, hidden)).rejects.toThrow(/row-level security/);
  });
});

describe("comments", () => {
  test("a viewer can comment and everyone who can see the post sees it", async () => {
    await comment(viewer, "Still available?");
    const other = await settledUser();
    expect(await visibleComments(other)).toHaveLength(1);
  });

  test("body must be 1 to 300 characters", async () => {
    await expect(comment(viewer, "   ")).rejects.toThrow(/comments_body_length/);
    await expect(comment(viewer, "a".repeat(301))).rejects.toThrow(/comments_body_length/);
    await expect(comment(viewer, "a".repeat(300))).resolves.toHaveLength(1);
  });

  test("can't comment on a hidden post", async () => {
    const hidden = await createPost(db, seller, "hidden");
    await expect(comment(viewer, "hi", hidden)).rejects.toThrow(/row-level security/);
  });

  test("comments disappear with their post", async () => {
    await comment(viewer, "Nice");
    await db.query("update posts set status = 'hidden' where id = $1", [post]);
    const other = await settledUser();
    expect(await visibleComments(other)).toHaveLength(0);
    expect(await visibleComments(viewer)).toHaveLength(0);
  });

  test("a suspended account can't comment", async () => {
    await db.query("update profiles set status = 'suspended' where id = $1", [viewer]);
    await expect(comment(viewer, "hi")).rejects.toThrow(/row-level security/);
  });

  test.each([
    "message me on wa.me/233241234567",
    "join t.me/deals",
    "see bit.ly/abc",
    "go to https://example.com",
    "HTTP://example.com",
    "call +233 24 123 4567",
    "call 0241234567",
    "call 024 123 4567",
  ])("new accounts can't post links or numbers in the first 24h: %s", async (body) => {
    const fresh = await createUser(db);
    await expect(comment(fresh, body)).rejects.toThrow(/links and phone numbers/);
  });

  test("new accounts can still write ordinary comments with prices", async () => {
    const fresh = await createUser(db);
    await expect(comment(fresh, "Is it GH₵ 120 or 150? I'm at Unity Hall, room 24")).resolves.toHaveLength(1);
  });

  test("after 24h, links are allowed", async () => {
    await expect(comment(viewer, "photos at https://example.com")).resolves.toHaveLength(1);
  });

  test("30 comments an hour, then blocked", async () => {
    for (let i = 0; i < 30; i++) await comment(viewer, `comment ${i}`);
    await expect(comment(viewer, "one more")).rejects.toThrow(/comment limit reached/);
  });

  test("authors can delete their own comment, not other people's", async () => {
    const [mine] = await comment(viewer, "mine");
    const other = await settledUser();
    expect(await asUser(db, other, "delete from comments where id = $1 returning id", [mine.id])).toHaveLength(0);
    expect(await asUser(db, viewer, "delete from comments where id = $1 returning id", [mine.id])).toHaveLength(1);
  });
});
