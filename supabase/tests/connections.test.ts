// Adding people (migration 21, CLAUDE.md §5 "Additions — Part 2").
// One add is one-way; two adds make friends and open a chat.
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createPost, createUser } from "./db";

let db: PGlite;

type AddResult = { status: "added" | "friends"; conversation_id: string | null };
type State = { i_added: boolean; they_added: boolean; conversation_id: string | null };

const add = async (me: string, them: string) =>
  (await asUser<{ add_person: AddResult }>(db, me, "select add_person($1)", [them]))[0].add_person;

const state = async (me: string, them: string) =>
  (await asUser<State>(db, me, "select * from connection_state($1)", [them]))[0];

const members = async (conv: string) =>
  (await db.query<{ user_id: string }>("select user_id from conversation_members where conversation_id = $1 order by user_id", [conv]))
    .rows.map((r) => r.user_id);

const ready = () => createUser(db, { cooldownPassed: true });

beforeAll(async () => {
  db = await createDb();
}, 60_000);

describe("add_person", () => {
  test("one add is one-way: the other person sees that you added them", async () => {
    const a = await ready();
    const b = await ready();
    expect(await add(a, b)).toEqual({ status: "added", conversation_id: null });
    expect(await state(a, b)).toEqual({ i_added: true, they_added: false, conversation_id: null });
    expect(await state(b, a)).toEqual({ i_added: false, they_added: true, conversation_id: null });
  });

  test("adding back makes you friends and opens a chat with no post", async () => {
    const a = await ready();
    const b = await ready();
    await add(a, b);
    const result = await add(b, a);
    expect(result.status).toBe("friends");
    expect(await members(result.conversation_id!)).toEqual([a, b].sort());
    const conv = await db.query<{ post_id: string | null }>("select post_id from conversations where id = $1", [result.conversation_id]);
    expect(conv.rows[0].post_id).toBeNull();
    expect(await state(a, b)).toEqual({ i_added: true, they_added: true, conversation_id: result.conversation_id });
  });

  test("friends can message without a request", async () => {
    const a = await ready();
    const b = await ready();
    await add(a, b);
    const { conversation_id } = await add(b, a);
    await asUser(db, a, "insert into messages (conversation_id, sender_id, body) values ($1, $2, 'Hi')", [conversation_id, a]);
    const read = await asUser(db, b, "select body from messages where conversation_id = $1", [conversation_id]);
    expect(read).toEqual([{ body: "Hi" }]);
  });

  test("adding back accepts a pending message request between you instead", async () => {
    const buyer = await ready();
    const seller = await createUser(db, { tier: 1, cooldownPassed: true });
    const post = await createPost(db, seller);
    const [req] = await asUser<{ id: string }>(db, buyer,
      "insert into message_requests (from_user_id, to_user_id, post_id) values ($1, $2, $3) returning id", [buyer, seller, post]);
    await add(seller, buyer);
    const result = await add(buyer, seller);
    expect(result.status).toBe("friends");
    const conv = await db.query<{ post_id: string }>("select post_id from conversations where id = $1", [result.conversation_id]);
    expect(conv.rows[0].post_id).toBe(post);
    const r = await db.query<{ status: string }>("select status from message_requests where id = $1", [req.id]);
    expect(r.rows[0].status).toBe("accepted");
  });

  test("becoming friends again reuses the chat you already have", async () => {
    const a = await ready();
    const b = await ready();
    await add(a, b);
    const first = await add(b, a);
    await asUser(db, a, "delete from connections where from_user_id = $1 and to_user_id = $2", [a, b]);
    const again = await add(a, b);
    expect(again).toEqual({ status: "friends", conversation_id: first.conversation_id });
  });

  test("adding twice changes nothing", async () => {
    const a = await ready();
    const b = await ready();
    await add(a, b);
    expect(await add(a, b)).toEqual({ status: "added", conversation_id: null });
    const n = await db.query<{ n: number }>("select count(*)::int as n from connections where from_user_id = $1", [a]);
    expect(n.rows[0].n).toBe(1);
  });

  test("the 24-hour new-account cooldown still applies to friends", async () => {
    const a = await createUser(db);
    const b = await ready();
    await add(a, b);
    const { conversation_id } = await add(b, a);
    await expect(asUser(db, a, "insert into messages (conversation_id, sender_id, body) values ($1, $2, 'Hi')", [conversation_id, a]))
      .rejects.toThrow(/cooldown/);
  });

  test("can't add yourself, an inactive account, or anyone blocked either way", async () => {
    const me = await ready();
    await expect(add(me, me)).rejects.toThrow(/can't add yourself/);

    const suspended = await ready();
    await db.query("update profiles set status = 'suspended' where id = $1", [suspended]);
    await expect(add(me, suspended)).rejects.toThrow(/not available/);

    const blocker = await ready();
    const blocked = await ready();
    await db.query("insert into blocks (blocker_id, blocked_id) values ($1, $2), ($3, $4)", [blocker, me, me, blocked]);
    await expect(add(me, blocker)).rejects.toThrow(/not available/);
    await expect(add(me, blocked)).rejects.toThrow(/not available/);
  });

  test("a suspended account can't add anyone", async () => {
    const me = await ready();
    const them = await ready();
    await db.query("update profiles set status = 'suspended' where id = $1", [me]);
    await expect(add(me, them)).rejects.toThrow(/not available/);
  });

  test("at most 50 adds a day", async () => {
    const me = await ready();
    for (let i = 0; i < 50; i++) {
      const other = await createUser(db);
      await db.query("insert into connections (from_user_id, to_user_id) values ($1, $2)", [me, other]);
    }
    await expect(add(me, await ready())).rejects.toThrow(/add limit reached/);
  });

  test("logged-out visitors can't call it", async () => {
    const them = await ready();
    await expect(asUser(db, null, "select add_person($1)", [them])).rejects.toThrow(/permission denied/);
  });
});

describe("connections table", () => {
  test("can't be written directly: adds go through add_person", async () => {
    const a = await ready();
    const b = await ready();
    await expect(asUser(db, a, "insert into connections (from_user_id, to_user_id) values ($1, $2)", [a, b]))
      .rejects.toThrow(/row-level security|permission denied/);
  });

  test("you can remove your own add, not someone else's", async () => {
    const a = await ready();
    const b = await ready();
    await add(a, b);
    expect(await asUser(db, b, "delete from connections where from_user_id = $1 returning from_user_id", [a])).toEqual([]);
    expect(await asUser(db, a, "delete from connections where from_user_id = $1 returning from_user_id", [a])).toHaveLength(1);
  });

  test("you only see adds that involve you", async () => {
    const a = await ready();
    const b = await ready();
    const stranger = await ready();
    await add(a, b);
    expect(await asUser(db, stranger, "select * from connections where from_user_id = $1", [a])).toEqual([]);
    expect(await asUser(db, b, "select * from connections where from_user_id = $1", [a])).toHaveLength(1);
  });

  test("blocking removes adds both ways", async () => {
    const a = await ready();
    const b = await ready();
    await add(a, b);
    await add(b, a);
    await asUser(db, a, "insert into blocks (blocker_id, blocked_id) values ($1, $2)", [a, b]);
    const n = await db.query<{ n: number }>(
      "select count(*)::int as n from connections where (from_user_id = $1 and to_user_id = $2) or (from_user_id = $2 and to_user_id = $1)", [a, b]);
    expect(n.rows[0].n).toBe(0);
  });
});

describe("added_me", () => {
  test("lists people who added you and you haven't added back, newest first", async () => {
    const me = await ready();
    const first = await ready();
    const second = await ready();
    const friend = await ready();
    const suspended = await ready();
    await add(first, me);
    await db.query("update connections set created_at = now() - interval '1 hour' where from_user_id = $1", [first]);
    await add(second, me);
    await add(friend, me);
    await add(me, friend);
    await add(suspended, me);
    await db.query("update profiles set status = 'suspended' where id = $1", [suspended]);

    const rows = await asUser<{ id: string }>(db, me, "select id from added_me(50)");
    expect(rows.map((r) => r.id)).toEqual([second, first]);
  });
});
