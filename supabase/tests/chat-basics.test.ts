// Chat basics (migration 29): emoji reactions and "Seen".
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createUser } from "./db";

let db: PGlite;

/** Two people in a chat with one message from `a`, made directly as superuser. */
async function chat() {
  const a = await createUser(db, { cooldownPassed: true });
  const b = await createUser(db, { cooldownPassed: true });
  const { rows: [c] } = await db.query<{ id: string }>("insert into conversations default values returning id");
  await db.query("insert into conversation_members (conversation_id, user_id) values ($1, $2), ($1, $3)", [c.id, a, b]);
  const { rows: [m] } = await db.query<{ id: string }>(
    "insert into messages (conversation_id, sender_id, body) values ($1, $2, 'Still available?') returning id", [c.id, a]);
  return { a, b, conv: c.id, message: m.id };
}

const react = (uid: string, message: string, emoji: string | null) =>
  asUser(db, uid, "select react_to_message($1, $2)", [message, emoji]);
const reactions = (uid: string, conv: string) =>
  asUser<{ user_id: string; emoji: string }>(db, uid,
    "select user_id, emoji from message_reactions where conversation_id = $1 order by created_at", [conv]);
const seen = async (uid: string, conv: string) =>
  (await asUser<{ chat_seen: string | null }>(db, uid, "select chat_seen($1)", [conv]))[0].chat_seen;

beforeAll(async () => {
  db = await createDb();
}, 60_000);

describe("reactions", () => {
  test("either person can react with one of the six, and change or remove it", async () => {
    const { a, b, conv, message } = await chat();
    await react(b, message, "❤️");
    await react(a, message, "👍");
    expect(await reactions(a, conv)).toEqual([{ user_id: b, emoji: "❤️" }, { user_id: a, emoji: "👍" }]);
    await react(b, message, "😂");
    expect((await reactions(a, conv)).find((r) => r.user_id === b)?.emoji).toBe("😂");
    await react(b, message, null);
    expect(await reactions(b, conv)).toEqual([{ user_id: a, emoji: "👍" }]);
  });

  test("only the six emoji", async () => {
    const { b, message } = await chat();
    await expect(react(b, message, "🍆")).rejects.toThrow(/unknown reaction/);
    await expect(react(b, message, "")).rejects.toThrow(/unknown reaction/);
  });

  test("people outside the chat can't react or see reactions", async () => {
    const { b, conv, message } = await chat();
    const stranger = await createUser(db, { cooldownPassed: true });
    await expect(react(stranger, message, "👍")).rejects.toThrow(/message not found/);
    await react(b, message, "👍");
    expect(await reactions(stranger, conv)).toEqual([]);
  });

  test("no reacting once blocked, or to a deleted message", async () => {
    const one = await chat();
    await db.query("insert into blocks (blocker_id, blocked_id) values ($1, $2)", [one.a, one.b]);
    await expect(react(one.b, one.message, "👍")).rejects.toThrow(/message not found/);
    const two = await chat();
    await db.query("update messages set deleted_at = now() where id = $1", [two.message]);
    await expect(react(two.b, two.message, "👍")).rejects.toThrow(/message not found/);
  });

  test("no writing to the table directly", async () => {
    const { b, conv, message } = await chat();
    await expect(asUser(db, b,
      "insert into message_reactions (message_id, conversation_id, user_id, emoji) values ($1, $2, $3, '👍')",
      [message, conv, b])).rejects.toThrow(/permission denied/);
  });
});

describe("chat_seen", () => {
  test("gives you when the other person last read the chat, nothing before they open it", async () => {
    const { a, b, conv } = await chat();
    expect(await seen(a, conv)).toBeNull();
    await asUser(db, b, "select mark_conversation_read($1)", [conv]);
    expect(await seen(a, conv)).not.toBeNull();
    // Your own reading isn't what you see.
    expect(await seen(b, conv)).toBeNull();
  });

  test("nothing for people outside the chat", async () => {
    const { b, conv } = await chat();
    await asUser(db, b, "select mark_conversation_read($1)", [conv]);
    const stranger = await createUser(db);
    expect(await seen(stranger, conv)).toBeNull();
  });
});
