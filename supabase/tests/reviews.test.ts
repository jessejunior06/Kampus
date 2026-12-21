// Reviews after a QR handover (migration 28).
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createPost, createUser } from "./db";

let db: PGlite;

/** A buyer and seller with a handover, confirmed `daysAgo` days ago (or not confirmed). */
async function handover(daysAgo: number | null = 0, pair?: { buyer: string; seller: string }) {
  const seller = pair?.seller ?? (await createUser(db, { tier: 1 }));
  const buyer = pair?.buyer ?? (await createUser(db));
  // Older posts move back a day, so one seller can have many handovers (3 posts a day).
  await db.query("update posts set created_at = created_at - interval '1 day' where author_id = $1", [seller]);
  const post = await createPost(db, seller);
  const { rows } = await db.query<{ id: string }>(
    `insert into handovers (post_id, buyer_id, seller_id, token_hash, expires_at, confirmed_at, confirmed_by)
     values ($1, $2, $3, 'x', now() + interval '15 minutes',
             case when $4::int is null then null else now() - make_interval(days => $4::int) end,
             case when $4::int is null then null else $3::uuid end)
     returning id`,
    [post, buyer, seller, daysAgo],
  );
  return { id: rows[0].id, buyer, seller, post };
}

const review = (uid: string, h: string, rating = 5, body: string | null = "Smooth, on time.") =>
  asUser<{ submit_review: { revealed: boolean } }>(db, uid, "select submit_review($1, $2, $3)", [h, rating, body]);
const visible = async (uid: string, h: string) =>
  (await asUser<{ reviewer_id: string }>(db, uid, "select reviewer_id from reviews where handover_id = $1", [h])).map((r) => r.reviewer_id);
const summary = async (viewer: string, user: string) =>
  (await asUser<{ review_count: number; average: string | null }>(db, viewer, "select * from review_summary($1)", [user]))[0];

beforeAll(async () => {
  db = await createDb();
}, 60_000);

describe("writing a review", () => {
  test("both people in a confirmed handover can review each other once", async () => {
    const h = await handover();
    const [first] = await review(h.buyer, h.id);
    expect(first.submit_review.revealed).toBe(false);
    const [second] = await review(h.seller, h.id, 4, null);
    expect(second.submit_review.revealed).toBe(true);
    await expect(review(h.buyer, h.id)).rejects.toThrow(/already reviewed/);
  });

  test("nobody else can, and not before the handover is confirmed", async () => {
    const h = await handover(null);
    await expect(review(h.buyer, h.id)).rejects.toThrow(/not confirmed/);
    const other = await handover();
    const stranger = await createUser(db);
    await expect(review(stranger, other.id)).rejects.toThrow(/handover not found/);
  });

  test("only within 14 days of the handover", async () => {
    const h = await handover(15);
    await expect(review(h.buyer, h.id)).rejects.toThrow(/review window closed/);
  });

  test("1 to 5 stars, one line, no links or phone numbers", async () => {
    const h = await handover();
    await expect(review(h.buyer, h.id, 0)).rejects.toThrow(/rating/);
    await expect(review(h.buyer, h.id, 6)).rejects.toThrow(/rating/);
    await expect(review(h.buyer, h.id, 5, "x".repeat(141))).rejects.toThrow(/too long/);
    await expect(review(h.buyer, h.id, 5, "Call me on 024 123 4567")).rejects.toThrow(/links or phone/);
    await expect(review(h.buyer, h.id, 5, "wa.me/233")).rejects.toThrow(/links or phone/);
  });

  test("no writing to the table directly", async () => {
    const h = await handover();
    await expect(asUser(db, h.buyer,
      "insert into reviews (handover_id, reviewer_id, reviewee_id, role, rating) values ($1, $2, $3, 'buyer', 5)",
      [h.id, h.buyer, h.seller])).rejects.toThrow(/permission denied/);
    await review(h.buyer, h.id, 2);
    const updated = await asUser(db, h.buyer, "update reviews set rating = 5 where handover_id = $1 returning id", [h.id]).catch(() => []);
    expect(updated).toEqual([]);
  });

  test("blocked either way: can't review", async () => {
    const h = await handover();
    await db.query("insert into blocks (blocker_id, blocked_id) values ($1, $2)", [h.seller, h.buyer]);
    await expect(review(h.buyer, h.id)).rejects.toThrow(/handover not found/);
  });
});

describe("blind until both are in", () => {
  test("hidden from the other person and everyone else until both review", async () => {
    const h = await handover();
    const viewer = await createUser(db);
    await review(h.buyer, h.id);
    expect(await visible(h.buyer, h.id)).toEqual([h.buyer]);
    expect(await visible(h.seller, h.id)).toEqual([]);
    expect(await visible(viewer, h.id)).toEqual([]);
    await review(h.seller, h.id);
    expect((await visible(viewer, h.id)).sort()).toEqual([h.buyer, h.seller].sort());
  });

  test("shown anyway once 14 days have passed", async () => {
    const h = await handover(13);
    await review(h.buyer, h.id);
    const viewer = await createUser(db);
    expect(await visible(viewer, h.id)).toEqual([]);
    await db.query("update handovers set confirmed_at = now() - interval '15 days' where id = $1", [h.id]);
    expect(await visible(viewer, h.id)).toEqual([h.buyer]);
  });

  test("the other person is told, and told again when both are in", async () => {
    const h = await handover();
    await review(h.buyer, h.id);
    await review(h.seller, h.id);
    const { rows } = await db.query<{ user_id: string; type: string }>(
      "select user_id, type from notifications where payload->>'handover_id' = $1 order by created_at", [h.id]);
    expect(rows).toEqual([{ user_id: h.seller, type: "review_waiting" }, { user_id: h.buyer, type: "reviews_revealed" }]);
  });
});

describe("the profile summary", () => {
  test("averages revealed reviews, one per reviewer", async () => {
    const seller = await createUser(db, { tier: 1 });
    const buyerA = await createUser(db);
    const buyerB = await createUser(db);
    const viewer = await createUser(db);
    for (const [buyer, rating] of [[buyerA, 5], [buyerA, 1], [buyerB, 4]] as const) {
      const h = await handover(0, { buyer, seller });
      await review(buyer, h.id, rating);
      await review(seller, h.id, 5);
      await new Promise((r) => setTimeout(r, 5));
    }
    // buyerA's newest (1) counts, their older 5 doesn't: (1 + 4) / 2.
    expect(await summary(viewer, seller)).toEqual({ review_count: 2, average: "2.5" });
  });

  test("unrevealed, hidden, blocked and closed accounts' reviews don't count", async () => {
    const seller = await createUser(db, { tier: 1 });
    const viewer = await createUser(db);
    const ids: string[] = [];
    const buyers: string[] = [];
    for (let i = 0; i < 4; i++) {
      const h = await handover(0, { buyer: await createUser(db), seller });
      await review(h.buyer, h.id, 5);
      buyers.push(h.buyer);
      ids.push(h.id);
    }
    expect((await summary(viewer, seller)).review_count).toBe(0);
    for (const id of ids) await review(seller, id, 5);
    expect((await summary(viewer, seller)).review_count).toBe(4);
    await db.query("update reviews set status = 'hidden' where handover_id = $1 and reviewer_id = $2", [ids[0], buyers[0]]);
    await db.query("insert into blocks (blocker_id, blocked_id) values ($1, $2)", [viewer, buyers[1]]);
    await db.query("update profiles set status = 'banned' where id = $1", [buyers[2]]);
    expect((await summary(viewer, seller)).review_count).toBe(1);
    const list = await asUser<{ reviewer_id: string }>(db, viewer, "select reviewer_id from review_list($1, 20)", [seller]);
    expect(list.map((r) => r.reviewer_id)).toEqual([buyers[3]]);
  });
});

describe("reporting and moderation", () => {
  test("a revealed review can be reported, and an admin can hide it", async () => {
    const h = await handover();
    await review(h.buyer, h.id, 1, "Never showed up");
    await review(h.seller, h.id, 5);
    const { rows } = await db.query<{ id: string }>("select id from reviews where reviewer_id = $1", [h.buyer]);
    const [rep] = await asUser<{ id: string }>(db, h.seller,
      "insert into reports (reporter_id, target_type, target_id, reason) values ($1, 'review', $2, 'harassment') returning id",
      [h.seller, rows[0].id]);
    const admin = await createUser(db);
    await db.query("insert into admins (user_id) values ($1)", [admin]);
    await db.query("select admin_moderate($1, $2, 'hide', null)", [admin, rep.id]);
    const { rows: after } = await db.query<{ status: string }>("select status from reviews where id = $1", [rows[0].id]);
    expect(after[0].status).toBe("hidden");
  });

  test("an unrevealed review can't be reported", async () => {
    const h = await handover();
    await review(h.buyer, h.id, 1);
    const { rows } = await db.query<{ id: string }>("select id from reviews where reviewer_id = $1", [h.buyer]);
    await expect(asUser(db, h.seller,
      "insert into reports (reporter_id, target_type, target_id, reason) values ($1, 'review', $2, 'harassment')",
      [h.seller, rows[0].id])).rejects.toThrow(/not available/);
  });
});
