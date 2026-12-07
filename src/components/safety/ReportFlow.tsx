"use client";
import { useState } from "react";
import { ReportSheet } from "@/components/safety/ReportSheet";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";
import type { ReportReason, ReportTarget } from "@/lib/safety/input";

export type ReportTargetRef = { targetType: ReportTarget; targetId: string };

type FlowProps = ReportTargetRef & { open: boolean; onClose: () => void };

/** ReportSheet wired to POST /api/reports. */
export function ReportFlow({ targetType, targetId, open, onClose }: FlowProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  async function submit(reason: ReportReason) {
    setBusy(true);
    setError(null);
    try {
      const { ok, data } = await postJson("/api/reports", { targetType, targetId, reason });
      if (ok) setSent(data.message ?? "Reported.");
      else setError(data.error ?? NETWORK_ERROR);
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setError(null);
    onClose();
  }

  return <ReportSheet open={open} onClose={close} onSubmit={submit} busy={busy} error={error} sent={sent} />;
}

/** A quiet "Report" text button, for comments. */
export function ReportButton(props: ReportTargetRef) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="text-sm text-ink-soft hover:text-ink" onClick={() => setOpen(true)}>Report</button>
      <ReportFlow {...props} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
