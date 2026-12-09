// §3 Tier 1 review: the decision an admin sends, and the copy both sides see. Pure.
import { ADMIN_GENERIC_ERROR } from "@/lib/admin/actions";

/** Private bucket for ID documents (migration 12). */
export const VERIFICATION_BUCKET = "verification-docs";

/** §3 rejection criteria, written as the sentence the student sees on /verify. */
export const REJECT_REASONS = {
  unreadable: "We couldn't read the document. Take a clear, well-lit photo of the whole ID.",
  name_mismatch: "The name on the document doesn't match your display name.",
  not_institution: "The document isn't from a Ghanaian university or college.",
  open_report: "Your account has an open report. Try again once it's resolved.",
} as const;
export type RejectReason = keyof typeof REJECT_REASONS;

export const REJECT_LABELS: Record<RejectReason, string> = {
  unreadable: "Unreadable",
  name_mismatch: "Name doesn't match",
  not_institution: "Not a Ghanaian tertiary institution",
  open_report: "Has an open report",
};

export const REVIEW_NOTE_MAX = 500;

export type ParsedReview =
  | { ok: true; decision: "approve" | "reject"; notes: string | null }
  | { ok: false; error: string };

const isReason = (value: unknown): value is RejectReason =>
  typeof value === "string" && Object.hasOwn(REJECT_REASONS, value);

export function parseReview(payload: unknown): ParsedReview {
  if (!payload || typeof payload !== "object") return { ok: false, error: "Invalid request." };
  const { decision, reason, notes } = payload as Record<string, unknown>;
  if (decision === "approve") return { ok: true, decision, notes: null };
  if (decision !== "reject") return { ok: false, error: "Invalid request." };
  if (!isReason(reason)) return { ok: false, error: "Pick a reason for the rejection." };

  const extra = typeof notes === "string" ? notes.trim() : "";
  if (extra.length > REVIEW_NOTE_MAX) return { ok: false, error: `Keep the note under ${REVIEW_NOTE_MAX} characters.` };
  return { ok: true, decision, notes: extra ? `${REJECT_REASONS[reason]} ${extra}` : REJECT_REASONS[reason] };
}

export function reviewErrorMessage(dbMessage: string): string {
  if (dbMessage.includes("already reviewed")) return "Someone already reviewed this one.";
  if (dbMessage.includes("isn't active")) return "That account is suspended or banned. Sort it out in Reports first.";
  if (dbMessage.includes("submission not found")) return "That submission doesn't exist.";
  if (dbMessage.includes("not an admin")) return "Only admins can do that.";
  return ADMIN_GENERIC_ERROR;
}
