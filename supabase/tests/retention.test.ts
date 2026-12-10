// §11 background jobs. pg_cron runs these as the database owner; the tests
// call them the same way, then backdate rows to simulate time passing.
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createPost, createUser } from "./db";

let db: PGlite;

const rows = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await rows<T>(sql, params))[0];

const runFrequent = () => db.query("select private.run_frequent_jobs()");
const runDaily = () => db.query("select private.run_daily_jobs()");

/** Two members, one conversation. */
async function conversation() {
  const a = await createUser(db, { cooldownPassed: true });
  const b = await createUser(db, { cooldownPassed: true });
  const { id } = (await one<{ id: string }>("insert into conversations default values returning id"))!;
  await db.query("insert into conversation_members (conversation_id, user_id) values ($1, $2), ($1, $3)", [id, a, b]);
  return { id, a, b };
}

async function message(conv: string, sender: string, ageDays: number, extra: { media?: string; mediaExpired?: boolean } = {}) {
  const { id } = (await one<{ id: string }>(
    "insert into messages (conversation_id, sender_id, body) values ($1, $2, 'hello') returning id", [conv, sender]))!;
  await db.query("update messages set created_at = now() - make_interval(days => $2) where id = $1", [id, ageDays]);
  if (extra.media) {
    await db.query(
      `update messages set media_path = $2,
         media_expires_at = case when $3 then now() - interval '1 minute' else now() + interval '1 hour' end
       where id = $1`, [id, extra.media, extra.mediaExpired ?? false]);
  }
  return id;
}

/** A notice to one member, already 8 days old, so the purge may go ahead. */
const oldNotice = (uid: string, conv: string) =>
  db.query(
    `insert into notifications (user_id, type, payload, created_at)
     values ($1, 'messages_expiring', jsonb_build_object('conversation_id', $2::text), now() - interval '8 days')`,
    [uid, conv]);

const queued = (bucket: string, path: string) =>
  one("select 1 as ok from storage_deletions where bucket = $1 and path = $2", [bucket, path]);

beforeAll(async () => {
  db = await createDb();
}, 60_000);

describe("chat media (24h)", () => {
  test("expired photos are queued for deletion and unlinked from the message", async () => {
    const c = await conversation();
    const id = await message(c.id, c.a, 0, { media: `${c.id}/old.jpg`, mediaExpired: true });
    await runFrequent();
    const m = await one<{ media_path: string | null; media_expires_at: string | null }>(
      "select media_path, media_expires_at from messages where id = $1", [id]);
    expect(m?.media_path).toBeNull();
    expect(m?.media_expires_at).not.toBeNull(); // kept, so the chat can say the photo expired
    expect(await queued("chat-media", `${c.id}/old.jpg`)).toBeDefined();
  });

  test("photos still inside their 24h stay", async () => {
    const c = await conversation();
    const id = await message(c.id, c.a, 0, { media: `${c.id}/new.jpg` });
    await runFrequent();
    expect((await one("select media_path from messages where id = $1", [id]))?.media_path).toBe(`${c.id}/new.jpg`);
    expect(await queued("chat-media", `${c.id}/new.jpg`)).toBeUndefined();
  });
});

describe("messages older than 90 days", () => {
  const notices = (conv: string) =>
    rows<{ user_id: string }>(
      "select user_id from notifications where type = 'messages_expiring' and payload->>'conversation_id' = $1", [conv]);

  test("both members are told 7 days before, once a week", async () => {
    const c = await conversation();
    await message(c.id, c.a, 84);
    await runFrequent();
    await runFrequent();
    expect((await notices(c.id)).map((n) => n.user_id).sort()).toEqual([c.a, c.b].sort());
  });

  test("a message is purged only after its notice is 7 days old", async () => {
    const c = await conversation();
    const old = await message(c.id, c.a, 91);
    const recent = await message(c.id, c.b, 10);
    await runFrequent();
    // No earlier notice: this run notifies instead of deleting.
    expect(await one("select 1 from messages where id = $1", [old])).toBeDefined();
    expect((await notices(c.id)).length).toBe(2);

    await db.query(
      "update notifications set created_at = now() - interval '8 days' where payload->>'conversation_id' = $1", [c.id]);
    await runFrequent();
    expect(await one("select 1 from messages where id = $1", [old])).toBeUndefined();
    expect(await one("select 1 from messages where id = $1", [recent])).toBeDefined();
  });

  test("messages under legal hold are kept", async () => {
    const c = await conversation();
    const held = await message(c.id, c.a, 120);
    const other = await createUser(db, { cooldownPassed: true });
    const conv2 = await conversation();
    const bySender = await message(conv2.id, conv2.a, 120);
    await db.query(
      `insert into reports (reporter_id, target_type, target_id, reason, legal_hold)
       values ($1, 'message', $2, 'harassment', true), ($1, 'user', $3, 'scam_or_no_delivery', true)`,
      [other, held, conv2.a]);
    await oldNotice(c.a, c.id);
    await oldNotice(conv2.a, conv2.id);
    await runFrequent();
    expect(await one("select 1 from messages where id = $1", [held])).toBeDefined();
    expect(await one("select 1 from messages where id = $1", [bySender])).toBeDefined();
  });

  test("a purged message's photo is queued too", async () => {
    const c = await conversation();
    const id = await message(c.id, c.a, 95, { media: `${c.id}/kept.jpg` });
    await oldNotice(c.a, c.id);
    await runFrequent();
    expect(await one("select 1 from messages where id = $1", [id])).toBeUndefined();
    expect(await queued("chat-media", `${c.id}/kept.jpg`)).toBeDefined();
  });
});

describe("verification documents", () => {
  async function submission(ageHours: number, status = "pending") {
    const uid = await createUser(db);
    const path = `${uid}/id.jpg`;
    const { id } = (await one<{ id: string }>(
      `insert into verification_submissions (user_id, document_path, status, created_at, delete_after)
       values ($1, $2, $3, now() - make_interval(hours => $4), now() - make_interval(hours => $4) + interval '24 hours')
       returning id`, [uid, path, status, ageHours]))!;
    return { id, uid, path };
  }

  test("reviewed documents past delete_after are queued and unlinked", async () => {
    const s = await submission(30, "approved");
    await runFrequent();
    expect((await one("select document_path from verification_submissions where id = $1", [s.id]))?.document_path).toBeNull();
    expect(await queued("verification-docs", s.path)).toBeDefined();
  });

  test("an unreviewed document still goes at 24h, and the student is asked to upload again", async () => {
    const s = await submission(25);
    await runFrequent();
    const row = await one<{ status: string; document_path: string | null; review_notes: string }>(
      "select status, document_path, review_notes from verification_submissions where id = $1", [s.id]);
    expect(row?.status).toBe("rejected");
    expect(row?.document_path).toBeNull();
    expect(row?.review_notes).toMatch(/upload it again/);
    expect(await one("select 1 from notifications where user_id = $1 and type = 'verification_rejected'", [s.uid]))
      .toBeDefined();
    expect(await queued("verification-docs", s.path)).toBeDefined();
  });

  test("documents inside their 24h stay", async () => {
    const s = await submission(2);
    await runFrequent();
    const row = await one("select status, document_path from verification_submissions where id = $1", [s.id]);
    expect(row).toEqual({ status: "pending", document_path: s.path });
  });
});

describe("message requests (14 days)", () => {
  test("pending requests older than 14 days expire; others stay", async () => {
    const to = await createUser(db, { cooldownPassed: true });
    const ids: Record<string, string> = {};
    for (const [name, status, days] of [["old", "pending", 15], ["young", "pending", 13], ["done", "accepted", 30]] as const) {
      const from = await createUser(db, { cooldownPassed: true });
      ids[name] = (await one<{ id: string }>(
        `insert into message_requests (from_user_id, to_user_id, status, created_at)
         values ($1, $2, $3, now() - make_interval(days => $4)) returning id`, [from, to, status, days]))!.id;
    }
    await runFrequent();
    const status = async (id: string) =>
      (await one<{ status: string }>("select status from message_requests where id = $1", [id]))?.status;
    expect(await status(ids.old)).toBe("expired");
    expect(await status(ids.young)).toBe("pending");
    expect(await status(ids.done)).toBe("accepted");
  });
});

describe("handover codes", () => {
  test("unconfirmed codes are removed a day after they expire; confirmed ones stay", async () => {
    const seller = await createUser(db, { tier: 1 });
    const buyer = await createUser(db);
    const post = await createPost(db, seller);
    const make = async (expiredAgo: string, confirmed: boolean) =>
      (await one<{ id: string }>(
        `insert into handovers (post_id, buyer_id, seller_id, token_hash, expires_at, confirmed_at, confirmed_by)
         values ($1, $2, $3, 'x', now() - $4::interval,
                 case when $5 then now() - $4::interval end, case when $5 then $3::uuid end)
         returning id`, [post, buyer, seller, expiredAgo, confirmed]))!.id;
    const stale = await make("2 days", false);
    const recent = await make("10 minutes", false); // keeps saying "code expired" when scanned
    const done = await make("30 days", true);
    await runFrequent();
    const left = (await rows<{ id: string }>("select id from handovers where id = any($1)", [[stale, recent, done]]))
      .map((r) => r.id);
    expect(left.sort()).toEqual([recent, done].sort());
  });
});

describe("daily jobs", () => {
  test("notifications older than 90 days are purged", async () => {
    const uid = await createUser(db);
    await db.query(
      `insert into notifications (user_id, type, created_at)
       values ($1, 'old', now() - interval '91 days'), ($1, 'new', now() - interval '89 days')`, [uid]);
    await runDaily();
    expect((await rows("select type from notifications where user_id = $1", [uid])).map((r) => r.type)).toEqual(["new"]);
  });

  test("students approved a year ago get one re-verification nag, logged, with no tier change", async () => {
    const uid = await createUser(db, { tier: 1 });
    await db.query(
      `insert into verification_submissions (user_id, document_path, status, reviewed_at, created_at)
       values ($1, null, 'approved', now() - interval '366 days', now() - interval '367 days')`, [uid]);
    await runDaily();
    await runDaily();
    expect((await rows("select 1 from notifications where user_id = $1 and type = 'reverify_due'", [uid])).length).toBe(1);
    expect((await rows("select 1 from audit_log where entity_id = $1 and action = 'verification.reverify_nag'", [uid])).length)
      .toBe(1);
    expect((await one("select tier from profiles where id = $1", [uid]))?.tier).toBe(1);
  });
});

describe("access", () => {
  test("signed-in users can't run the jobs", async () => {
    const uid = await createUser(db);
    await expect(asUser(db, uid, "select private.run_frequent_jobs()")).rejects.toThrow();
    await expect(asUser(db, uid, "select private.run_daily_jobs()")).rejects.toThrow();
  });

  test("the deletion queue is invisible to users", async () => {
    await db.query("insert into storage_deletions (bucket, path) values ('chat-media', 'someone/secret.jpg')");
    const uid = await createUser(db);
    await expect(asUser(db, uid, "select * from storage_deletions")).rejects.toThrow(/permission denied/);
    await expect(asUser(db, uid, "insert into storage_deletions (bucket, path) values ('post-media', 'x')"))
      .rejects.toThrow();
  });
});
