"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ACTION_LABELS, confirmPrompt, type AdminAction } from "@/lib/admin/actions";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";

type Props = { reportId: string; actions: AdminAction[]; personName: string | null };

/** Notes + one button per action; every action asks for confirmation first (§9). */
export function ActionPanel({ reportId, actions, personName }: Props) {
  const router = useRouter();
  const [notes, setNotes] = useState("");
  const [pending, setPending] = useState<AdminAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  function choose(action: AdminAction) {
    setPending(action);
    setDone(null);
    setError(null);
  }

  async function confirm() {
    if (!pending) return;
    setBusy(true);
    setError(null);
    try {
      const res = await postJson(`/api/admin/reports/${reportId}/actions`, { action: pending, notes });
      if (!res.ok) {
        setError(res.data.error ?? NETWORK_ERROR);
        return;
      }
      setDone(`${ACTION_LABELS[pending]}: done. Logged.`);
      setPending(null);
      setNotes("");
      router.refresh();
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Resolution notes</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={1000}
          rows={3}
          placeholder="What you checked and why. Required for a ban."
          className="w-full rounded-sm border border-ink/10 bg-paper p-3 text-[15px] outline-none focus:border-ink/40"
        />
      </label>

      {pending ? (
        <div className="space-y-3 rounded border border-ink/10 p-4">
          <p className="font-medium">{confirmPrompt(pending, personName)}</p>
          <div className="flex gap-2">
            <Button size="sm" onClick={confirm} disabled={busy}>
              {busy ? "Saving…" : `Yes, ${ACTION_LABELS[pending].toLowerCase()}`}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setPending(null)} disabled={busy}>Cancel</Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {actions.map((a) => (
            <Button key={a} size="sm" variant="outline" onClick={() => choose(a)}>{ACTION_LABELS[a]}</Button>
          ))}
        </div>
      )}

      {error && <p role="alert" className="text-sm text-accent">{error}</p>}
      {done && <p role="status" className="text-sm text-ink-soft">{done}</p>}
    </div>
  );
}
