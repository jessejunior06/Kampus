/** Days between "Delete my account" and the account being removed for good (§9). */
export const GRACE_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

export type DeletionFields = {
  status: string;
  deletion_requested_at: string | null;
  status_before_deletion: string | null;
};

/** §9: "Type DELETE to confirm". Exactly that word; spaces around it are forgiven. */
export function isDeleteConfirmation(input: unknown): boolean {
  return typeof input === "string" && input.trim() === "DELETE";
}

/** The last moment the account can be restored. */
export function restoreDeadline(requestedAt: string): Date {
  return new Date(new Date(requestedAt).getTime() + GRACE_DAYS * DAY_MS);
}

/** A deleted account can come back within the grace period, to the status it had before. */
export function canRestore(profile: DeletionFields, now = new Date()): boolean {
  if (profile.status !== "deleted" || !profile.deletion_requested_at || !profile.status_before_deletion) return false;
  return now < restoreDeadline(profile.deletion_requested_at);
}
