"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";
import { REJECT_LABELS, REJECT_REASONS, REVIEW_NOTE_MAX, type RejectReason } from "@/lib/verification/review";

type Props = { submissionId: string; name: string };
type Choice = "approve" | "reject" | null;

const FIELD = "w-full rounded-sm border border-ink/10 bg-paper p-3 text-[15px] outline-none focus:border-ink/40";

/** §9 /admin/tier1: Approve or Reject (with a §3 reason), each confirmed before it's sent. */
export function ReviewPanel({ submissionId, name }: Props) {
  const router = useRouter();
  const [choice, setChoice] = useState<Choice>(null);
  const [reason, setReason] = useState<RejectReason | "">("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const res = await postJson(`/api/admin/verifications/${submissionId}`, { decision: choice, reason, notes });
      if (!res.ok) {
        setError(res.data.error ?? NETWORK_ERROR);
        return;
      }
      router.refresh();
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  const prompt = choice === "approve"
    ? `Approve ${name} as a student? They'll be able to post, and the document is deleted now.`
    : `Reject ${name}'s document? They'll see the reason, and the document is deleted now.`;

  return (
    <div className="space-y-3">
      {choice === "reject" && (
        <div className="space-y-3">
          <select value={reason} onChange={(e) => setReason(e.target.value as RejectReason)} className={`${FIELD} pr-9`} aria-label="Reason">
            <option value="" disabled>Choose a reason</option>
            {(Object.keys(REJECT_REASONS) as RejectReason[]).map((r) => <option key={r} value={r}>{REJECT_LABELS[r]}</option>)}
          </select>
          {reason && <p className="text-sm text-ink-soft">They&apos;ll see: {REJECT_REASONS[reason]}</p>}
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={REVIEW_NOTE_MAX} rows={2}
            placeholder="Anything to add (optional, shown to them)" aria-label="Extra note" className={FIELD} />
        </div>
      )}

      {choice ? (
        <div className="space-y-3 rounded border border-ink/10 p-4">
          <p className="font-medium">{prompt}</p>
          <div className="flex gap-2">
            <Button size="sm" onClick={confirm} disabled={busy || (choice === "reject" && !reason)}>
              {busy ? "Saving…" : choice === "approve" ? "Yes, approve" : "Yes, reject"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setChoice(null)} disabled={busy}>Cancel</Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => setChoice("approve")}>Approve</Button>
          <Button size="sm" variant="outline" onClick={() => setChoice("reject")}>Reject</Button>
        </div>
      )}

      {error && <p role="alert" className="text-sm text-accent">{error}</p>}
    </div>
  );
}
