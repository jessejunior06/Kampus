// Profile bios: students can edit their own, up to 160 characters, with no links or phone numbers
// (migration 16). The app checks the same things; this is the floor if the API is bypassed.
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createUser } from "./db";

let db: PGlite;

const setBio = (uid: string, target: string, bio: string | null) =>
  asUser(db, uid, "update profiles set bio = $2 where id = $1 returning id", [target, bio]);

const bioOf = async (uid: string) =>
  (await asUser<{ bio: string | null }>(db, uid, "select bio from profiles where id = $1", [uid]))[0]?.bio;

beforeAll(async () => {
  db = await createDb();
}, 60_000);

describe("profiles.bio", () => {
  test("a student can set and clear their own bio", async () => {
    const me = await createUser(db);
    await setBio(me, me, "Level 300 CS. Thrift on weekends.");
    expect(await bioOf(me)).toBe("Level 300 CS. Thrift on weekends.");
    await setBio(me, me, null);
    expect(await bioOf(me)).toBeNull();
  });

  test("can't be longer than 160 characters", async () => {
    const me = await createUser(db);
    await setBio(me, me, "a".repeat(160));
    await expect(setBio(me, me, "a".repeat(161))).rejects.toThrow(/profiles_bio_ok/);
  });

  test("can't hold links or phone numbers", async () => {
    const me = await createUser(db);
    for (const bio of ["wa.me/233201234567", "https://example.com", "Call 0201234567", "+233 20 123 4567"]) {
      await expect(setBio(me, me, bio)).rejects.toThrow(/profiles_bio_ok/);
    }
  });

  test("can't edit someone else's bio (RLS)", async () => {
    const me = await createUser(db);
    const other = await createUser(db);
    expect(await setBio(me, other, "hacked")).toEqual([]);
    expect(await bioOf(other)).toBeNull();
  });
});
