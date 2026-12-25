import { isUuid } from "@/lib/posts/input";

// Labels map 1:1 to the reports.reason check constraint (§5). The order is §8's ReportSheet order.
export const REPORT_REASONS = [
  { value: "scam_or_no_delivery", label: "Scam or didn't deliver" },
  { value: "impersonation", label: "Impersonation" },
  { value: "counterfeit", label: "Counterfeit" },
  { value: "nudity", label: "Nudity" },
  { value: "harassment", label: "Harassment" },
  { value: "spam", label: "Spam" },
  { value: "wrong_category", label: "Wrong category" },
  { value: "other", label: "Other" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["value"];

export const REPORT_TARGETS = ["post", "comment", "message", "user", "review"] as const;
export type ReportTarget = (typeof REPORT_TARGETS)[number];

export type ReportInput = { targetType: ReportTarget; targetId: string; reason: ReportReason };

export const REPORT_SENT = "Reported. An admin will review it.";
export const REPORT_GENERIC_ERROR = "Couldn't send that report. Check your connection and try again.";
export const REPORT_LIMIT_ERROR = "You've sent 10 reports today. Try again tomorrow.";
const INVALID = "That report isn't valid.";

const isReason = (v: unknown): v is ReportReason => REPORT_REASONS.some((r) => r.value === v);
const isTarget = (v: unknown): v is ReportTarget => REPORT_TARGETS.includes(v as ReportTarget);

/** Validates a report from the client. The reporter id is never read from here. */
export function parseReport(payload: unknown): { ok: true; report: ReportInput } | { ok: false; error: string } {
  if (typeof payload !== "object" || payload === null) return { ok: false, error: INVALID };
  const { targetType, targetId, reason } = payload as Record<string, unknown>;
  if (!isTarget(targetType) || !isUuid(targetId) || !isReason(reason)) return { ok: false, error: INVALID };
  return { ok: true, report: { targetType, targetId, reason } };
}

/** Maps a database error (migration 9) to SlydThru copy. */
export function reportErrorMessage(dbMessage: string): string {
  if (dbMessage.includes("duplicate key")) return "You've already reported this.";
  if (dbMessage.includes("report limit reached")) return REPORT_LIMIT_ERROR;
  if (dbMessage.includes("not available") || dbMessage.includes("row-level security")) {
    return "This can't be reported. It may have been removed.";
  }
  return REPORT_GENERIC_ERROR;
}

/** §8 voice: "Block Nana? You won't see each other's posts or messages." */
export const blockPrompt = (name: string) => `Block ${name}? You won't see each other's posts or messages.`;
