// §12: SlydThru is 18+ (confirmed with the user, 2026-12-04). The date of birth
// is checked at signup and never stored: a profile row existing means the
// check passed.

export const MIN_AGE = 18;
const MAX_AGE = 100;
const DOB_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export const UNDER_AGE_ERROR = "SlydThru is for students 18 and over.";
export const INVALID_DOB_ERROR = "Enter your date of birth.";

export type AgeCheck = { ok: true } | { ok: false; error: string };

type Ymd = { y: number; m: number; d: number };

function parseDob(raw: string): Ymd | null {
  const match = DOB_PATTERN.exec(raw);
  if (!match) return null;
  const [y, m, d] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  // Reject dates JS would roll over, like 30 February.
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return null;
  }
  return { y, m, d };
}

/** Whole years between the birth date and `today` (UTC, which is Ghana time). */
function ageOn(dob: Ymd, today: Date): number {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth() + 1;
  const d = today.getUTCDate();
  const hadBirthday = m > dob.m || (m === dob.m && d >= dob.d);
  return y - dob.y - (hadBirthday ? 0 : 1);
}

/** Validates a `YYYY-MM-DD` date of birth and enforces the 18+ rule. */
export function checkAge(raw: string, today: Date = new Date()): AgeCheck {
  const dob = parseDob(raw);
  if (!dob) return { ok: false, error: INVALID_DOB_ERROR };
  const age = ageOn(dob, today);
  if (age < 0 || age > MAX_AGE) return { ok: false, error: INVALID_DOB_ERROR };
  if (age < MIN_AGE) return { ok: false, error: UNDER_AGE_ERROR };
  return { ok: true };
}
