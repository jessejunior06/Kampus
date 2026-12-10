import { z } from "zod";

const ENDPOINT_MAX = 1000;
const EXACT_HOSTS = new Set(["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"]);
const HOST_SUFFIXES = [".notify.windows.com", ".push.apple.com"];

/**
 * SECURITY: SSRF (§10). web-push POSTs to the subscription's endpoint from our
 * server, so only the browsers' real push services are allowed.
 */
export function isPushServiceUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.port !== "" || url.username || url.password) return false;
  return EXACT_HOSTS.has(url.hostname) || HOST_SUFFIXES.some((s) => url.hostname.endsWith(s));
}

const base64url = (max: number) => z.string().min(1).max(max).regex(/^[A-Za-z0-9_-]+=*$/);

const schema = z.object({
  endpoint: z.string().max(ENDPOINT_MAX).refine(isPushServiceUrl),
  keys: z.object({ p256dh: base64url(200), auth: base64url(100) }),
});

export type StoredSubscription = { endpoint: string; p256dh: string; auth: string };

/** A browser's PushSubscription.toJSON(), checked. Null when anything is off. */
export function parseSubscription(input: unknown): StoredSubscription | null {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return null;
  return { endpoint: parsed.data.endpoint, p256dh: parsed.data.keys.p256dh, auth: parsed.data.keys.auth };
}
