import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { serverEnv } from "@/lib/env";

// SECURITY: rate limits (§10). §10 says signup/login are "per IP", but §0
// forbids IP-based rate limiting, so those are keyed by device fingerprint
// and email hash instead. Never key on an IP address.
const LIMITS = {
  signup: { tokens: 5, window: "1 h" },
  login: { tokens: 10, window: "1 h" },
  appeal: { tokens: 3, window: "1 d" },
  post: { tokens: 3, window: "1 d" },
  // Approved 2026-12-05 (not in §10); also enforced by the comments_guard trigger.
  comment: { tokens: 30, window: "1 h" },
  // §10; also enforced by the mr_guard and messages_guard triggers (migration 8).
  request: { tokens: 20, window: "1 d" },
  message: { tokens: 100, window: "1 h" },
  // §10; also enforced by the reports_guard trigger (migration 9).
  report: { tokens: 10, window: "1 d" },
  // Not in §10: caps guesses at the emailed code per address (brute-force guard).
  verify: { tokens: 10, window: "1 h" },
  // Not in §10: caps guesses at an admin's authenticator code per user (brute-force guard).
  mfa: { tokens: 10, window: "1 h" },
  // Not in §10: caps push sign-ups per user, so one account can't pile up devices.
  push: { tokens: 20, window: "1 d" },
  // Not in §10: caps social link saves per user (5 platforms, room for fixing typos).
  socials: { tokens: 50, window: "1 d" },
  // Not in §10: caps bio saves per user (room for a few rewrites a day).
  bio: { tokens: 20, window: "1 d" },
  // Not in §10: username saves per user (the database also allows one change per 30 days).
  username: { tokens: 10, window: "1 d" },
  avatar: { tokens: 10, window: "1 d" },
  postEdit: { tokens: 20, window: "1 d" },
  wanted: { tokens: 3, window: "1 d" },
  // Noticeboard and lost and found (migration 31): 3 a day across the three kinds.
  board: { tokens: 3, window: "1 d" },
  saleState: { tokens: 30, window: "1 d" },
  // Reviews after a handover (migration 28): one per handover anyway.
  review: { tokens: 20, window: "1 d" },
  // Chat basics (migration 29). Typing signals are sent at most every 3 seconds.
  typing: { tokens: 40, window: "1 m" },
  reaction: { tokens: 200, window: "1 h" },
  // Saved-search alerts (migration 30): 5 at a time anyway.
  alerts: { tokens: 20, window: "1 d" },
  // Not in §10: adding people (CLAUDE.md §5 Part 2); add_person() also caps at 50 a day.
  add: { tokens: 50, window: "1 d" },
  // Not in §10: "Download my data" builds a zip from every table; a few a day is plenty.
  export: { tokens: 3, window: "1 d" },
  // Not in §10: delete / restore account, per user.
  account: { tokens: 5, window: "1 d" },
  // Not in §10: ending sessions and adding or removing passkeys, per user.
  sessions: { tokens: 30, window: "1 d" },
  // Not in §10: passkey sign-in attempts per device fingerprint, like login.
  passkey: { tokens: 10, window: "1 h" },
  // Not in §10: handover codes per buyer; create_handover() also caps at 20/hour (migration 18).
  handover: { tokens: 20, window: "1 h" },
  // Not in §10: scans per seller. Wrong 6-digit codes are capped at 10/hour in the database.
  handoverConfirm: { tokens: 30, window: "1 h" },
  // Not in §10: chat photos per user. Each one costs a nudity scan; also counts toward messages.
  chatPhoto: { tokens: 20, window: "1 h" },
} as const;

export type LimitName = keyof typeof LIMITS;
const limiters = new Map<LimitName, Ratelimit>();

function getLimiter(name: LimitName): Ratelimit | null {
  const url = serverEnv.upstashUrl();
  const token = serverEnv.upstashToken();
  if (!url || !token) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Upstash Redis is not configured");
    }
    console.warn(`rate limit "${name}" skipped: Upstash not configured (dev only)`);
    return null;
  }
  const existing = limiters.get(name);
  if (existing) return existing;
  const { tokens, window } = LIMITS[name];
  const limiter = new Ratelimit({
    redis: new Redis({ url, token }),
    limiter: Ratelimit.slidingWindow(tokens, window),
    prefix: `kampus:${name}`,
  });
  limiters.set(name, limiter);
  return limiter;
}

/** Returns true if the action is allowed for every key given. */
export async function allow(name: LimitName, keys: string[]): Promise<boolean> {
  const limiter = getLimiter(name);
  if (!limiter) return true;
  const results = await Promise.all(keys.map((k) => limiter.limit(k)));
  return results.every((r) => r.success);
}
