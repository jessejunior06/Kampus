"use client";
import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  currentSubscription, isStandalone, needsHomeScreen, pushSupported, turnOnPush,
} from "@/lib/push/browser";

export type PushCardState = "hidden" | "offer" | "homescreen" | "blocked" | "failed";

const DISMISS_KEY = "kampus.push.dismissed";

const COPY: Record<Exclude<PushCardState, "hidden">, { title: string; body: string }> = {
  offer: {
    title: "Know when someone messages you",
    body: "Notifications say who it's from, never what they wrote.",
  },
  failed: {
    title: "Couldn't turn on notifications",
    body: "Check your connection and try again.",
  },
  homescreen: {
    title: "Notifications on iPhone",
    body: "Tap Share, then Add to Home Screen. Open SlydThru from there and turn them on.",
  },
  blocked: {
    title: "Notifications are blocked",
    body: "Allow them for SlydThru in your browser's site settings, then come back.",
  },
};

async function initialState(publicKey: string | null): Promise<PushCardState> {
  if (!publicKey || localStorage.getItem(DISMISS_KEY)) return "hidden";
  if (needsHomeScreen(navigator.userAgent, isStandalone())) return "homescreen";
  if (!pushSupported()) return "hidden";
  if (Notification.permission === "denied") return "blocked";
  if (Notification.permission === "granted" && (await currentSubscription())) return "hidden";
  return "offer";
}

/**
 * The opt-in at the top of /chats. Hidden once on or dismissed. `preview`
 * pins a state for /style and skips every browser check.
 */
export function PushCard({ publicKey, preview }: { publicKey: string | null; preview?: PushCardState }) {
  const [state, setState] = useState<PushCardState>(preview ?? "hidden");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (preview) return;
    let live = true;
    initialState(publicKey).then((s) => live && setState(s)).catch(() => live && setState("hidden"));
    return () => { live = false; };
  }, [publicKey, preview]);

  if (state === "hidden") return null;

  function dismiss() {
    if (!preview) localStorage.setItem(DISMISS_KEY, "1");
    setState("hidden");
  }

  async function turnOn() {
    if (!publicKey || preview) return;
    setBusy(true);
    try {
      const result = await turnOnPush(publicKey);
      setState(result === "on" ? "hidden" : result === "blocked" ? "blocked" : "failed");
    } catch {
      setState("failed");
    } finally {
      setBusy(false);
    }
  }

  const copy = COPY[state];
  const canTurnOn = state === "offer" || state === "failed";
  return (
    <section aria-label="Notifications" className="flex gap-3 rounded border border-ink/10 p-4">
      <BellRing aria-hidden className="mt-0.5 size-5 shrink-0 text-ink" strokeWidth={1.8} />
      <div className="min-w-0 flex-1 space-y-3">
        <div className="space-y-1">
          <p className="font-medium text-ink">{copy.title}</p>
          <p className="text-sm text-ink-soft">{copy.body}</p>
        </div>
        <div className="flex gap-2">
          {canTurnOn && (
            <Button size="sm" onClick={turnOn} disabled={busy}>
              {busy ? "Turning on" : "Turn on"}
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={dismiss}>
            {canTurnOn ? "Not now" : "OK"}
          </Button>
        </div>
      </div>
    </section>
  );
}
