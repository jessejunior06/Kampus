import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createUser } from "./db";

let db: PGlite;
let admin: string;
let student: string;

/** Runs one statement as the server's service-role client. */
async function asService<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  await db.exec("begin");
  try {
    await db.exec("set local role service_role");
    const res = await db.query<T>(sql, params);
    await db.exec("commit");
    return res.rows;
  } catch (err) {
    await db.exec("rollback");
    throw err;
  }
}

const submit = (uid: string, path = `${uid}/id.jpg`) =>
  asUser<{ id: string }>(db, uid,
    "insert into verification_submissions (user_id, document_path) values ($1, $2) returning id", [uid, path]);

const review = (submission: string, decision: string, notes: string | null = null, by = admin) =>
  asService<{ path: string | null }>(
    "select admin_review_verification($1, $2, $3, $4) as path", [by, submission, decision, notes]);

const one = async <T>(sql: string, params: unknown[]) => (await db.query<T>(sql, params)).rows[0];

beforeAll(async () => {
  db = await createDb();
  admin = await createUser(db);
  await db.query("insert into admins (user_id) values ($1)", [admin]);
}, 60_000);

beforeEach(async () => {
  student = await createUser(db);
});

describe("verification submissions", () => {
  test("a student can submit a document in their own folder", async () => {
    const [row] = await submit(student);
    expect(row.id).toBeTruthy();
  });

  test("a document path in someone else's folder is refused", async () => {
    const other = await createUser(db);
    await expect(submit(student, `${other}/id.jpg`)).rejects.toThrow(/check constraint/);
  });

  test("only one pending submission at a time", async () => {
    await submit(student);
    await expect(submit(student, `${student}/second.jpg`)).rejects.toThrow(/duplicate key/);
  });

  test("the private verification-docs bucket exists", async () => {
    const bucket = await one<{ public: boolean }>("select public from storage.buckets where id = 'verification-docs'", []);
    expect(bucket.public).toBe(false);
  });
});

describe("admin_review_verification", () => {
  test("only the server (service role) can call it", async () => {
    const [sub] = await submit(student);
    await expect(asUser(db, admin, "select admin_review_verification($1, $2, 'approve', null)", [admin, sub.id]))
      .rejects.toThrow(/permission denied/);
  });

  test("refuses a caller who isn't an admin", async () => {
    const [sub] = await submit(student);
    await expect(review(sub.id, "approve", null, student)).rejects.toThrow(/not an admin/);
  });

  test("approve makes the student Tier 1, logs it and returns the file to delete", async () => {
    const [sub] = await submit(student);
    const [{ path }] = await review(sub.id, "approve");
    expect(path).toBe(`${student}/id.jpg`);

    expect((await one<{ tier: number }>("select tier from profiles where id = $1", [student])).tier).toBe(1);
    const row = await one<{ status: string; reviewed_by: string; due: boolean }>(
      "select status, reviewed_by, delete_after <= now() as due from verification_submissions where id = $1", [sub.id]);
    expect(row).toMatchObject({ status: "approved", reviewed_by: admin, due: true });

    const action = await one<{ action: string; target_user_id: string }>(
      "select action, target_user_id from moderation_actions where admin_id = $1 order by created_at desc limit 1", [admin]);
    expect(action).toMatchObject({ action: "verification.approve", target_user_id: student });
    const audit = await one<{ action: string; entity_id: string }>(
      "select action, entity_id from audit_log where entity_id = $1", [sub.id]);
    expect(audit.action).toBe("verification.approve");
    const note = await one<{ type: string }>("select type from notifications where user_id = $1", [student]);
    expect(note.type).toBe("verification_approved");
  });

  test("reject keeps Tier 0, stores the reason and tells the student", async () => {
    const [sub] = await submit(student);
    await review(sub.id, "reject", "The ID is unreadable.");
    expect((await one<{ tier: number }>("select tier from profiles where id = $1", [student])).tier).toBe(0);
    const row = await one<{ status: string; review_notes: string }>(
      "select status, review_notes from verification_submissions where id = $1", [sub.id]);
    expect(row).toMatchObject({ status: "rejected", review_notes: "The ID is unreadable." });
    const note = await one<{ type: string; payload: { notes: string } }>(
      "select type, payload from notifications where user_id = $1", [student]);
    expect(note).toMatchObject({ type: "verification_rejected", payload: { notes: "The ID is unreadable." } });
  });

  test("a rejected student can submit again", async () => {
    const [sub] = await submit(student);
    await review(sub.id, "reject", "Name doesn't match.");
    await expect(submit(student, `${student}/again.jpg`)).resolves.toHaveLength(1);
  });

  test("reject needs a reason", async () => {
    const [sub] = await submit(student);
    await expect(review(sub.id, "reject", "  ")).rejects.toThrow(/reason/);
  });

  test("a submission can only be reviewed once", async () => {
    const [sub] = await submit(student);
    await review(sub.id, "approve");
    await expect(review(sub.id, "reject", "Changed my mind")).rejects.toThrow(/already reviewed/);
  });

  test("unknown decisions and missing submissions are refused", async () => {
    const [sub] = await submit(student);
    await expect(review(sub.id, "maybe")).rejects.toThrow(/unknown decision/);
    await expect(review("00000000-0000-4000-8000-000000000000", "approve")).rejects.toThrow(/submission not found/);
  });

  test("a suspended account can't be approved", async () => {
    const [sub] = await submit(student);
    await db.query("update profiles set status = 'suspended' where id = $1", [student]);
    await expect(review(sub.id, "approve")).rejects.toThrow(/isn't active/);
  });

  test("the server can clear the document path once the file is gone", async () => {
    const [sub] = await submit(student);
    await review(sub.id, "approve");
    await asService("update verification_submissions set document_path = null where id = $1", [sub.id]);
    const row = await one<{ document_path: string | null }>(
      "select document_path from verification_submissions where id = $1", [sub.id]);
    expect(row.document_path).toBeNull();
  });
});
