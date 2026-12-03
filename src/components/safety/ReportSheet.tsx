"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

// Labels map 1:1 to the reports.reason check constraint (§5).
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

type Props = { open: boolean; onClose: () => void; onSubmit: (reason: ReportReason) => void };

/** Bottom sheet for reporting a post, comment, message or user. */
export function ReportSheet({ open, onClose, onSubmit }: Props) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-ink/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full space-y-4 rounded-t border-t border-ink/10 bg-paper p-5"
      >
        <h2 id="report-title" className="font-display text-2xl font-bold">Report</h2>
        <ul className="space-y-1">
          {REPORT_REASONS.map((r) => (
            <li key={r.value}>
              <button
                onClick={() => setReason(r.value)}
                aria-pressed={reason === r.value}
                className={cn("w-full rounded-sm px-3 py-2.5 text-left", reason === r.value ? "bg-ink text-paper" : "hover:bg-ink/[0.06]")}
              >
                {r.label}
              </button>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
          <Button className="flex-1" disabled={!reason} onClick={() => reason && onSubmit(reason)}>Send report</Button>
        </div>
      </div>
    </div>
  );
}
