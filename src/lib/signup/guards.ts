// §4 signup guards. Pure functions, no secrets: safe to unit-test.
import { createHash } from "node:crypto";
import disposableDomains from "disposable-email-domains";

export const DISPOSABLE_EMAIL_ERROR = "Please use a permanent email address.";
export const INVALID_EMAIL_ERROR = "Enter a valid email address.";
export const TURNSTILE_ERROR = "Couldn't verify you're human. Try again.";
export const APPEAL_PREFIX = "[APPEAL]";
export const FINGERPRINT_FLAG_DETAILS = "Fingerprint used by 3+ accounts";
const MAX_APPEAL_LENGTH = 2000;
const TURNSTILE_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const disposable: ReadonlySet<string> = new Set(disposableDomains as string[]);

export type FingerprintAction = "ok" | "watch" | "flag";

export type EmailCheck =
  | { ok: true; email: string }
  | { ok: false; error: string };

export function checkEmail(raw: string): EmailCheck {
  const email = raw.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) return { ok: false, error: INVALID_EMAIL_ERROR };
  const domain = email.slice(email.lastIndexOf("@") + 1);
  if (disposable.has(domain)) return { ok: false, error: DISPOSABLE_EMAIL_ERROR };
  return { ok: true, email };
}

/** Fails closed: any error or non-success means "not verified". */
export async function verifyTurnstile(
  token: string,
  secret: string,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  if (!token) return false;
  const body = new FormData();
  body.set("secret", secret);
  body.set("response", token);
  try {
    const res = await fetchImpl(TURNSTILE_URL, { method: "POST", body });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch (err) {
    console.error("turnstile verification failed", err);
    return false;
  }
}

/** Server-side hash so the raw FingerprintJS visitorId is never stored. */
export function hashFingerprint(visitorId: string): string {
  return createHash("sha256").update(visitorId).digest("hex");
}

export type FingerprintReport = {
  reporter_id: null;
  target_type: "user";
  target_id: string;
  reason: "other";
  details: string;
  priority: "urgent";
};

/** Signal only: "flag" suspends for admin review. Never bans. */
export function fingerprintOutcome(
  userId: string,
  action: FingerprintAction,
): { suspend: boolean; report: FingerprintReport | null } {
  if (action !== "flag") return { suspend: false, report: null };
  return {
    suspend: true,
    report: {
      reporter_id: null,
      target_type: "user",
      target_id: userId,
      reason: "other",
      details: FINGERPRINT_FLAG_DETAILS,
      priority: "urgent",
    },
  };
}

export type AppealReport = {
  reporter_id: string;
  target_type: "user";
  target_id: string;
  reason: "other";
  details: string;
};

export function buildAppealReport(
  userId: string,
  text: string,
): { ok: true; report: AppealReport } | { ok: false; error: string } {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, error: "Tell us why this is a mistake." };
  if (trimmed.length > MAX_APPEAL_LENGTH) {
    return { ok: false, error: `Keep it under ${MAX_APPEAL_LENGTH} characters.` };
  }
  return {
    ok: true,
    report: {
      reporter_id: userId,
      target_type: "user",
      target_id: userId,
      reason: "other",
      details: `${APPEAL_PREFIX} ${trimmed}`,
    },
  };
}
