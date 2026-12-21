"use client";
import { useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import type { AlertInput } from "@/lib/alerts/input";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";

type Props = { alert: AlertInput; /** /style: no saving. */ live?: boolean };

/** On Explore: save this search, and hear when someone posts something matching (migration 30). */
export function GetAlertsButton({ alert, live = true }: Props) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!live) { setState("done"); return; }
    setState("busy");
    setError(null);
    const res = await postJson("/api/alerts", alert).catch(() => null);
    if (res?.ok) { setState("done"); return; }
    setState("idle");
    setError(res?.data.error ?? NETWORK_ERROR);
  }

  if (state === "done") {
    return (
      <p className="text-sm text-ink-soft">
        Alert on. We&apos;ll tell you when someone posts this.{" "}
        <Link href="/profile/alerts" className="text-indigo underline">Manage alerts</Link>
      </p>
    );
  }
  return (
    <div className="space-y-1">
      <button type="button" onClick={save} disabled={state === "busy"}
        className="inline-flex h-9 items-center gap-1.5 rounded-pill border border-ink/20 px-4 text-sm hover:bg-ink/[0.04] disabled:opacity-50">
        <Bell aria-hidden strokeWidth={1.8} className="h-4 w-4" />
        {state === "busy" ? "Saving" : "Get alerts for this search"}
      </button>
      {error && <p role="alert" className="text-sm text-ink">{error}</p>}
    </div>
  );
}
