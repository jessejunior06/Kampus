"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { REPORT_REASONS, type ReportReason } from "@/lib/safety/input";

export { REPORT_REASONS, type ReportReason };

type Props = {
  open: boolean;
  onClose: () => void;
  onSubmit: (reason: ReportReason) => void;
  busy?: boolean;
  error?: string | null;
  /** Shown in place of the reasons once the report went through. */
  sent?: string | null;
};

/** Bottom sheet for reporting a post, comment, message or user. */
export function ReportSheet({ open, onClose, onSubmit, busy = false, error = null, sent = null }: Props) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-ink/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        onClick={(e) => e.stopPropagation()}
        className="mx-auto w-full max-w-md space-y-4 rounded-t border-t border-ink/10 bg-paper p-5"
      >
        <h2 id="report-title" className="font-display text-2xl font-bold">Report</h2>
        {sent ? (
          <>
            <p role="status">{sent}</p>
            <Button className="w-full" onClick={onClose}>Done</Button>
          </>
        ) : (
          <>
            <ul className="space-y-1">
              {REPORT_REASONS.map((r) => (
                <li key={r.value}>
                  <button
                    type="button"
                    onClick={() => setReason(r.value)}
                    aria-pressed={reason === r.value}
                    className={cn("w-full rounded-sm px-3 py-2.5 text-left", reason === r.value ? "bg-ink text-paper" : "hover:bg-ink/[0.06]")}
                  >
                    {r.label}
                  </button>
                </li>
              ))}
            </ul>
            {error && <p role="alert" className="text-sm">{error}</p>}
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
              <Button className="flex-1" disabled={!reason || busy} onClick={() => reason && onSubmit(reason)}>
                {busy ? "Sending" : "Send report"}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
