import "server-only";
import { Redis } from "@upstash/redis";
import { serverEnv } from "@/lib/env";
import { TYPING_TTL_MS } from "./reactions";

// "typing…" (decided by the user, 2026-12-21). A Redis hash per chat: user id → when they
// last typed. Nothing is written to the database and nothing outlives a few seconds.
// The session cookie stays httpOnly (§10): the browser never holds a Supabase token, so
// typing goes through the app's server instead of a live Supabase connection.

let client: Redis | null | undefined;

function redis(): Redis | null {
  if (client !== undefined) return client;
  const url = serverEnv.upstashUrl();
  const token = serverEnv.upstashToken();
  client = url && token ? new Redis({ url, token }) : null;
  return client;
}

const key = (conversationId: string) => `kampus:typing:${conversationId}`;

/** Records that this member is typing. Callers check membership first. */
export async function markTyping(conversationId: string, userId: string): Promise<void> {
  const r = redis();
  if (!r) return;
  await r.hset(key(conversationId), { [userId]: Date.now() });
  await r.pexpire(key(conversationId), TYPING_TTL_MS);
}

/** Stops "typing…" once a message is sent. */
export async function clearTyping(conversationId: string, userId: string): Promise<void> {
  const r = redis();
  if (!r) return;
  await r.hdel(key(conversationId), userId);
}

/** True if someone other than the viewer typed in the last few seconds. Errors read as false. */
export async function otherIsTyping(conversationId: string, viewerId: string, now = Date.now()): Promise<boolean> {
  const r = redis();
  if (!r) return false;
  try {
    const all = await r.hgetall<Record<string, number | string>>(key(conversationId));
    return Object.entries(all ?? {}).some(([uid, at]) => uid !== viewerId && now - Number(at) < TYPING_TTL_MS);
  } catch {
    return false;
  }
}
