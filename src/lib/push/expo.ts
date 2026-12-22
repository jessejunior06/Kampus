import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PushPayload } from "./copy";
import type { PushResult } from "./send";

/** Expo's push service. SECURITY: SSRF (§10) — a fixed address, never one from a user or the database. */
export const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
/** Expo's limit per request. */
const BATCH = 100;
/** A day, as for web push: a phone that's off longer than that doesn't need yesterday's ping. */
const TTL_SECONDS = 86_400;
const TIMEOUT_MS = 5_000;

type Row = { id: string; token: string };
type Ticket = { status: "ok" | "error"; details?: { error?: string } };
type Options = { fetcher?: typeof fetch; accessToken?: string | undefined };

/** One message per install. SECURITY: only who and where (PushPayload), never message or comment text. */
function message(token: string, payload: PushPayload) {
  return {
    to: token, title: payload.title, body: payload.body, data: { url: payload.url },
    sound: "default", ttl: TTL_SECONDS, collapseId: payload.tag, threadId: payload.tag,
  };
}

async function sendBatch(rows: Row[], payload: PushPayload, fetcher: typeof fetch, accessToken?: string): Promise<Ticket[] | null> {
  const headers: Record<string, string> = { accept: "application/json", "content-type": "application/json" };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  try {
    const res = await fetcher(EXPO_PUSH_URL, {
      method: "POST", headers, body: JSON.stringify(rows.map((r) => message(r.token, payload))),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      // SECURITY: no tokens or payload in logs (§10); a token lets anyone push to that phone.
      console.error("expo push failed", { status: res.status });
      return null;
    }
    const json = (await res.json()) as { data?: Ticket[] };
    return Array.isArray(json.data) ? json.data : null;
  } catch {
    console.error("expo push failed", { status: "network" });
    return null;
  }
}

/**
 * Sends one notification to every app install of the given users (service-role client),
 * in batches of 100. Installs Expo reports as DeviceNotRegistered are deleted.
 */
export async function sendExpoPush(
  admin: SupabaseClient, userIds: readonly string[], payload: PushPayload,
  { fetcher = fetch, accessToken = process.env.EXPO_ACCESS_TOKEN }: Options = {},
): Promise<PushResult> {
  if (userIds.length === 0) return { sent: 0, removed: 0 };
  const { data, error } = await admin.from("push_tokens").select("id, token").in("user_id", [...userIds]);
  if (error) {
    console.error("push tokens read failed", { code: error.code });
    return { sent: 0, removed: 0 };
  }
  const rows = (data ?? []) as Row[];
  const batches = Array.from({ length: Math.ceil(rows.length / BATCH) }, (_, i) => rows.slice(i * BATCH, (i + 1) * BATCH));
  const results = await Promise.all(batches.map((b) => sendBatch(b, payload, fetcher, accessToken)));

  const sent = results.flatMap((tickets) => tickets ?? []).filter((t) => t.status === "ok").length;
  const goneIds = batches.flatMap((batch, b) =>
    batch.filter((_, i) => results[b]?.[i]?.details?.error === "DeviceNotRegistered").map((r) => r.id));
  if (goneIds.length > 0) {
    const { error: deleteError } = await admin.from("push_tokens").delete().in("id", goneIds);
    if (deleteError) console.error("push token cleanup failed", { code: deleteError.code });
  }
  return { sent, removed: goneIds.length };
}
