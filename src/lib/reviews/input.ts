// Reviews after a QR handover (migration 28): rules and wording shared by the API and pages.

export const REVIEW_BODY_MAX = 140;
export const REVIEW_WINDOW_DAYS = 14;
/** Fewer reviewers than this and the profile shows a count, not an average. */
export const MIN_REVIEWS_FOR_AVERAGE = 3;
export const RATINGS = [1, 2, 3, 4, 5] as const;

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_MS = REVIEW_WINDOW_DAYS * DAY_MS;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export type ParsedReview = { ok: true; rating: number; body: string | null } | { ok: false; error: string };

export function parseReview(payload: unknown): ParsedReview {
  if (typeof payload !== "object" || payload === null) return { ok: false, error: "Invalid request." };
  const { rating, body } = payload as Record<string, unknown>;
  if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: "Pick 1 to 5 stars." };
  }
  if (body !== undefined && body !== null && typeof body !== "string") return { ok: false, error: "Invalid request." };
  const text = typeof body === "string" ? body.trim() : "";
  if (text.length > REVIEW_BODY_MAX) return { ok: false, error: `Keep it to ${REVIEW_BODY_MAX} characters.` };
  return { ok: true, rating, body: text || null };
}

/** Reviews open once the seller scans, and close 14 days later (the database checks too). */
export function canReview(confirmedAt: string | null, now: Date): boolean {
  if (!confirmedAt) return false;
  return now.getTime() - new Date(confirmedAt).getTime() < WINDOW_MS;
}

/** When a review shows even if the other person never writes theirs: "21 Dec". */
export function revealDate(confirmedAt: string): string {
  const d = new Date(new Date(confirmedAt).getTime() + WINDOW_MS);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function stars(rating: number): string {
  return "★".repeat(rating) + "☆".repeat(5 - rating);
}

/** The profile line: "4.7 · 3 reviews", or just the count below 3 reviewers. */
export function ratingLabel(count: number, average: number | null): string | null {
  if (count === 0) return null;
  const noun = count === 1 ? "1 review" : `${count} reviews`;
  if (count < MIN_REVIEWS_FOR_AVERAGE || average === null) return noun;
  return `${average.toFixed(1)} · ${noun}`;
}

const ERRORS: [string, string][] = [
  ["already reviewed", "You've already reviewed this handover."],
  ["review window closed", `Reviews close ${REVIEW_WINDOW_DAYS} days after the handover.`],
  ["no links or phone numbers", "Reviews can't have links or phone numbers."],
  ["handover not confirmed", "You can review once the seller has scanned the code."],
  ["handover not found", "You can't review this handover."],
  ["rating must be", "Pick 1 to 5 stars."],
  ["review too long", `Keep it to ${REVIEW_BODY_MAX} characters.`],
];

/** A user-facing message for a submit_review error, or null if it isn't one of ours. */
export function reviewErrorMessage(dbMessage: string): string | null {
  return ERRORS.find(([key]) => dbMessage.includes(key))?.[1] ?? null;
}
