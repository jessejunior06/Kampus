// Social links on profiles: only real platform links can be stored, and RLS
// shows them by the owner's visibility choice (§6 socials_read).
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createPost, createUser } from "./db";

let db: PGlite;

const save = (uid: string, platform: string, url: string, visibility = "everyone") =>
  asUser(db, uid,
    `insert into social_links (user_id, platform, url, visibility) values ($1, $2, $3, $4)
     on conflict (user_id, platform) do update set url = excluded.url, visibility = excluded.visibility`,
    [uid, platform, url, visibility]);

const visibleTo = async (viewer: string, owner: string) =>
  (await asUser<{ platform: string }>(db, viewer,
    "select platform from social_links where user_id = $1 order by platform", [owner])).map((r) => r.platform);

beforeAll(async () => {
  db = await createDb();
}, 60_000);

describe("social_links url check", () => {
  test("accepts the platform's own links", async () => {
    const me = await createUser(db);
    await save(me, "instagram", "https://instagram.com/ama");
    await save(me, "whatsapp", "https://wa.me/233201234567");
    await save(me, "x", "https://twitter.com/ama");
    expect(await visibleTo(me, me)).toEqual(["instagram", "whatsapp", "x"]);
  });

  test("refuses script links, other sites and lookalike hosts", async () => {
    const me = await createUser(db);
    for (const url of [
      "javascript:alert(1)",
      "http://instagram.com/ama",
      "https://instagram.com.evil.example/ama",
      "https://instagram.com@evil.example/ama",
      "https://evil.example/instagram.com/",
      "https://instagram.com/",
      "https://instagram.com/a b",
      `https://instagram.com/${"a".repeat(200)}`,
    ]) {
      await expect(save(me, "instagram", url)).rejects.toThrow(/social_links_url_ok/);
    }
  });

  test("a link for one platform can't be saved under another", async () => {
    const me = await createUser(db);
    await expect(save(me, "whatsapp", "https://instagram.com/ama")).rejects.toThrow(/social_links_url_ok/);
  });
});

describe("social_links visibility", () => {
  test("nobody: only the owner; everyone: anyone signed in", async () => {
    const owner = await createUser(db);
    const viewer = await createUser(db);
    await save(owner, "instagram", "https://instagram.com/owner", "everyone");
    await save(owner, "tiktok", "https://tiktok.com/@owner", "nobody");
    expect(await visibleTo(viewer, owner)).toEqual(["instagram"]);
    expect(await visibleTo(owner, owner)).toEqual(["instagram", "tiktok"]);
  });

  test("after request: only once a request between them was accepted", async () => {
    const seller = await createUser(db, { tier: 1 });
    const buyer = await createUser(db, { cooldownPassed: true });
    await save(seller, "whatsapp", "https://wa.me/233201234567", "request_accepted");
    expect(await visibleTo(buyer, seller)).toEqual([]);

    const post = await createPost(db, seller);
    const [req] = (await db.query<{ id: string }>(
      "insert into message_requests (from_user_id, to_user_id, post_id) values ($1, $2, $3) returning id",
      [buyer, seller, post])).rows;
    await asUser(db, seller, "select accept_message_request($1)", [req.id]);
    expect(await visibleTo(buyer, seller)).toEqual(["whatsapp"]);
  });

  test("students can't write someone else's links", async () => {
    const owner = await createUser(db);
    const other = await createUser(db);
    await expect(asUser(db, other,
      "insert into social_links (user_id, platform, url) values ($1, 'x', 'https://x.com/fake')", [owner]))
      .rejects.toThrow(/row-level security/);
  });
});
