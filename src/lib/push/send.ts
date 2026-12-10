import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendNotification, WebPushError } from "web-push";
import type { PushPayload } from "./copy";
import { isPushServiceUrl } from "./subscription";

export type Vapid = { publicKey: string; privateKey: string; subject: string };
export type PushResult = { sent: number; removed: number };

/** A day: a phone that's off longer than that doesn't need yesterday's ping. */
const TTL_SECONDS = 86_400;
const TIMEOUT_MS = 5_000;
const GONE = new Set([404, 410]);

type Row = { id: string; endpoint: string; p256dh: string; auth: string };

/** Push settings from the environment, or null when push isn't set up. */
export function vapidFromEnv(): Vapid | null {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
}

async function deliver(row: Row, body: string, vapid: Vapid): Promise<"sent" | "gone" | "failed"> {
  // SECURITY: SSRF (§10) — re-checked at send time, not only at subscribe time.
  if (!isPushServiceUrl(row.endpoint)) return "gone";
  try {
    await sendNotification(
      { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
      body,
      { vapidDetails: vapid, TTL: TTL_SECONDS, timeout: TIMEOUT_MS },
    );
    return "sent";
  } catch (err) {
    const status = err instanceof WebPushError ? err.statusCode : undefined;
    if (status !== undefined && GONE.has(status)) return "gone";
    // SECURITY: no endpoint or payload in logs; the endpoint is a capability.
    console.error("push send failed", { status: status ?? "network" });
    return "failed";
  }
}

/**
 * Sends one notification to every device of the given users (service-role
 * client). Devices the push service reports gone are deleted.
 */
export async function sendPush(
  admin: SupabaseClient, userIds: readonly string[], payload: PushPayload, vapid: Vapid | null = vapidFromEnv(),
): Promise<PushResult> {
  if (!vapid || userIds.length === 0) return { sent: 0, removed: 0 };
  const { data, error } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", [...userIds]);
  if (error) {
    console.error("push subscriptions read failed", { code: error.code });
    return { sent: 0, removed: 0 };
  }
  const rows = (data ?? []) as Row[];
  const body = JSON.stringify(payload);
  const outcomes = await Promise.all(rows.map((row) => deliver(row, body, vapid)));
  const goneIds = rows.filter((_, i) => outcomes[i] === "gone").map((r) => r.id);
  if (goneIds.length > 0) {
    const { error: deleteError } = await admin.from("push_subscriptions").delete().in("id", goneIds);
    if (deleteError) console.error("push subscription cleanup failed", { code: deleteError.code });
  }
  return { sent: outcomes.filter((o) => o === "sent").length, removed: goneIds.length };
}
