/** What a SlydThru handover QR holds: 24 random bytes as base64url (§10). */
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32}$/;
const CODE_PATTERN = /^\d{6}$/;

export type ConfirmInput = { kind: "token"; token: string } | { kind: "code"; code: string };

/** The seller's scan ({ token }) or typed code ({ code }). Null for anything else. */
export function parseConfirmInput(body: unknown): ConfirmInput | null {
  if (typeof body !== "object" || body === null) return null;
  const { token, code } = body as Record<string, unknown>;
  if (typeof token === "string" && TOKEN_PATTERN.test(token)) return { kind: "token", token };
  if (typeof code === "string") {
    const digits = code.replace(/[\s-]/g, "");
    if (CODE_PATTERN.test(digits)) return { kind: "code", code: digits };
  }
  return null;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const REPORT_WINDOW_MS = 24 * 60 * 60 * 1000;
const pad = (n: number) => String(n).padStart(2, "0");

/** "14:05, 11 Dec 2026". Ghana runs on UTC. */
export function receiptTime(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** §9: "option to report an issue within 24h" of the confirmation. */
export function canReportIssue(confirmedAt: string, now: Date): boolean {
  return now.getTime() - new Date(confirmedAt).getTime() < REPORT_WINDOW_MS;
}

/** "14:05" left on a code, or null once it has expired. */
export function timeLeft(expiresAt: string, now: Date): string | null {
  const ms = new Date(expiresAt).getTime() - now.getTime();
  if (ms <= 0) return null;
  const seconds = Math.ceil(ms / 1000);
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}

/** "042913" → "042 913", easier to read out over a bad connection. */
export function formatCode(code: string): string {
  return `${code.slice(0, 3)} ${code.slice(3)}`;
}

export type ConfirmStatus = "confirmed" | "already" | "expired" | "not_found" | "invalid" | "too_many";

const CONFIRM_ERRORS: Record<Exclude<ConfirmStatus, "confirmed">, string> = {
  not_found: "That isn't a SlydThru code for one of your posts. Ask the buyer to show it again.",
  expired: "That code has expired. Ask the buyer to tap Regenerate.",
  already: "This handover is already confirmed.",
  invalid: "That code didn't match. Check the 6 digits with the buyer.",
  too_many: "Too many wrong codes. Wait an hour, or scan the QR instead.",
};

export function confirmError(status: Exclude<ConfirmStatus, "confirmed">): string {
  return CONFIRM_ERRORS[status];
}

const CREATE_ERRORS: Array<[RegExp, string]> = [
  [/no accepted request/, "You can make a code once the seller has accepted your message request about this post."],
  [/own post/, "This is your own post. The buyer shows the code; you scan it."],
  [/blocked/, "You can't hand over with this person."],
  [/post not found/, "This post isn't available any more."],
  [/account not active/, "One of your accounts isn't active, so a handover can't be recorded."],
  [/too many codes/, "Too many codes in the last hour. Wait a while and try again."],
];

/** A plain reason for a create_handover() refusal, or null if it's unexpected. */
export function createError(dbMessage: string): string | null {
  return CREATE_ERRORS.find(([pattern]) => pattern.test(dbMessage))?.[1] ?? null;
}
