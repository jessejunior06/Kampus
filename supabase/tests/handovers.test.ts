import { createHash, randomBytes } from "node:crypto";
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createPost, createUser } from "./db";

// Migration 18: QR handover (§9, §10, §14).
let db: PGlite;
beforeAll(async () => { db = await createDb(); }, 60_000);

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** What the app does: random token, hashed; 6-digit code hashed with the token hash as salt. */
function makeCode() {
  const token = randomBytes(24).toString("base64url");
  const code = String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0");
  const tokenHash = sha256(token);
  return { token, code, tokenHash, codeHash: sha256(`${tokenHash}:${code}`) };
}

/** A seller's post and a buyer whose request about it was accepted. */
async function deal({ accepted = true } = {}) {
  const seller = await createUser(db, { tier: 1 });
  const buyer = await createUser(db, { cooldownPassed: true });
  const post = await createPost(db, seller);
  await db.query(
    "insert into message_requests (from_user_id, to_user_id, post_id, status) values ($1, $2, $3, $4)",
    [buyer, seller, post, accepted ? "accepted" : "pending"],
  );
  return { seller, buyer, post };
}

async function create(buyer: string, post: string, c = makeCode()) {
  const rows = await asUser<{ id: string; expires_at: string }>(db, buyer,
    "select * from create_handover($1, $2, $3)", [post, c.tokenHash, c.codeHash]);
  return { ...c, id: rows[0].id, expiresAt: rows[0].expires_at };
}

const byToken = (uid: string, token: string) =>
  asUser<{ r: { status: string } }>(db, uid, "select confirm_handover_token($1) as r", [token]).then((x) => x[0].r);
const byCode = (uid: string, code: string) =>
  asUser<{ r: { status: string } }>(db, uid, "select confirm_handover_code($1) as r", [code]).then((x) => x[0].r);

describe("creating a handover code", () => {
  test("buyer with an accepted request gets a code that lasts 15 minutes", async () => {
    const d = await deal();
    const h = await create(d.buyer, d.post);
    const minutes = (new Date(h.expiresAt).getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(14);
    expect(minutes).toBeLessThanOrEqual(15);
    const { rows } = await db.query<{ seller_id: string }>("select seller_id from handovers where id = $1", [h.id]);
    expect(rows[0].seller_id).toBe(d.seller);
  });

  test("needs an accepted request about that post", async () => {
    const d = await deal({ accepted: false });
    await expect(create(d.buyer, d.post)).rejects.toThrow(/no accepted request/);
  });

  test("seller can't make one for their own post", async () => {
    const d = await deal();
    await expect(create(d.seller, d.post)).rejects.toThrow(/own post/);
  });

  test("refused when either side has blocked the other", async () => {
    const d = await deal();
    await db.query("insert into blocks (blocker_id, blocked_id) values ($1, $2)", [d.seller, d.buyer]);
    await expect(create(d.buyer, d.post)).rejects.toThrow(/blocked/);
  });

  test("a new code ends the previous one", async () => {
    const d = await deal();
    const first = await create(d.buyer, d.post);
    await create(d.buyer, d.post);
    expect(await byToken(d.seller, first.token)).toMatchObject({ status: "expired" });
  });

  test("buyers can no longer insert rows directly", async () => {
    const d = await deal();
    const c = makeCode();
    await expect(asUser(db, d.buyer,
      `insert into handovers (post_id, buyer_id, seller_id, token_hash, expires_at)
       values ($1, $2, $3, $4, now() + interval '15 minutes')`, [d.post, d.buyer, d.seller, c.tokenHash])).rejects.toThrow();
  });

  test("nobody signed in can read the stored hashes", async () => {
    const d = await deal();
    const h = await create(d.buyer, d.post);
    await expect(asUser(db, d.seller, "select code_hash from handovers where id = $1", [h.id])).rejects.toThrow(/permission denied/);
    await expect(asUser(db, d.seller, "select token_hash from handovers where id = $1", [h.id])).rejects.toThrow(/permission denied/);
    const ok = await asUser(db, d.seller, "select id, confirmed_at, expires_at from handovers where id = $1", [h.id]);
    expect(ok).toHaveLength(1);
  });
});

describe("confirming with the QR token (§14)", () => {
  test("seller scans → confirmed, and both can see it", async () => {
    const d = await deal();
    const h = await create(d.buyer, d.post);
    expect(await byToken(d.seller, h.token)).toMatchObject({ status: "confirmed", handover_id: h.id });
    const seen = await asUser<{ confirmed_at: string | null }>(db, d.buyer, "select confirmed_at from handovers where id = $1", [h.id]);
    expect(seen[0].confirmed_at).not.toBeNull();
  });

  test("re-scan is rejected (single-use)", async () => {
    const d = await deal();
    const h = await create(d.buyer, d.post);
    await byToken(d.seller, h.token);
    expect(await byToken(d.seller, h.token)).toMatchObject({ status: "already" });
  });

  test("after 16 minutes it's expired", async () => {
    const d = await deal();
    const h = await create(d.buyer, d.post);
    await db.query("update handovers set expires_at = now() - interval '1 minute' where id = $1", [h.id]);
    expect(await byToken(d.seller, h.token)).toMatchObject({ status: "expired" });
  });

  test("someone else's scan finds nothing", async () => {
    const d = await deal();
    const h = await create(d.buyer, d.post);
    const stranger = await createUser(db, { tier: 1 });
    expect(await byToken(stranger, h.token)).toMatchObject({ status: "not_found" });
    expect(await byToken(d.buyer, h.token)).toMatchObject({ status: "not_found" });
  });
});

describe("confirming with the 6-digit code", () => {
  test("works the same as the QR", async () => {
    const d = await deal();
    const h = await create(d.buyer, d.post);
    expect(await byCode(d.seller, h.code)).toMatchObject({ status: "confirmed", handover_id: h.id });
    expect(await byCode(d.seller, h.code)).toMatchObject({ status: "already" });
  });

  test("only matches the seller's own handovers", async () => {
    const d = await deal();
    const h = await create(d.buyer, d.post);
    const other = await createUser(db, { tier: 1 });
    expect(await byCode(other, h.code)).toMatchObject({ status: "invalid" });
  });

  test("stops after 10 wrong codes in an hour, even with the right one", async () => {
    const d = await deal();
    const h = await create(d.buyer, d.post);
    const wrong = h.code === "000000" ? "111111" : "000000";
    for (let i = 0; i < 10; i++) expect(await byCode(d.seller, wrong)).toMatchObject({ status: "invalid" });
    expect(await byCode(d.seller, h.code)).toMatchObject({ status: "too_many" });
  });

  test("users can't call the internal confirm step directly", async () => {
    const d = await deal();
    const h = await create(d.buyer, d.post);
    await expect(asUser(db, d.seller,
      "select private.complete_handover(h) from handovers h where h.id = $1", [h.id])).rejects.toThrow(/permission denied/);
  });
});
