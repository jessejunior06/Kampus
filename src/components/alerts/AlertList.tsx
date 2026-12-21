"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { alertHref, isPaused, MAX_ALERTS } from "@/lib/alerts/input";
import type { AlertView } from "@/lib/alerts/load";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";

type Props = { alerts: AlertView[]; now: string; /** /style: no saving. */ live?: boolean };

/** Profile → Alerts: each saved search, with Delete; paused ones can be turned back on. */
export function AlertList({ alerts, now, live = true }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const paused = alerts.some((a) => isPaused(a.lastUsedAt, new Date(now)));

  async function run(key: string, url: string, method: "POST" | "DELETE") {
    if (!live) return;
    setBusy(key);
    setError(null);
    const res = await postJson(url, {}, method).catch(() => null);
    setBusy(null);
    if (!res?.ok) { setError(res?.data.error ?? NETWORK_ERROR); return; }
    router.refresh();
  }

  if (alerts.length === 0) {
    return (
      <p className="text-ink-soft">
        No alerts yet. Search or pick a category on{" "}
        <Link href="/explore" className="text-indigo underline">Explore</Link>, then tap &ldquo;Get alerts for this search&rdquo;.
      </p>
    );
  }
  return (
    <div className="space-y-4">
      {paused && (
        <div className="flex items-center justify-between gap-3 rounded border border-ink/10 p-3">
          <p className="text-sm text-ink-soft">Some alerts paused after 60 days without a visit.</p>
          <button type="button" onClick={() => run("resume", "/api/alerts/resume", "POST")} disabled={busy !== null}
            className="inline-flex h-9 shrink-0 items-center rounded-pill bg-ink px-4 text-sm text-paper hover:bg-ink/90 disabled:opacity-50">
            Turn back on
          </button>
        </div>
      )}
      <ul className="divide-y divide-ink/10 rounded border border-ink/10">
        {alerts.map((a) => (
          <li key={a.id} className="flex items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <Link href={alertHref(a)} className="block truncate font-medium hover:underline">{a.label}</Link>
              <p className="text-xs text-ink-soft">{isPaused(a.lastUsedAt, new Date(now)) ? "Paused" : "On"}</p>
            </div>
            <button type="button" onClick={() => run(a.id, `/api/alerts/${a.id}`, "DELETE")} disabled={busy !== null}
              className="inline-flex h-9 shrink-0 items-center rounded-pill border border-ink/20 px-4 text-sm hover:bg-ink/[0.04] disabled:opacity-50">
              {busy === a.id ? "Deleting" : "Delete"}
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="text-sm text-ink">{error}</p>}
      <p className="text-sm text-ink-soft">{alerts.length} of {MAX_ALERTS}. At most one notification per alert every 6 hours.</p>
    </div>
  );
}
