"use client";

import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { formatCode, timeLeft } from "@/lib/handover/input";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";

type Ticket = { id: string; token: string; code: string; expiresAt: string };

const POLL_MS = 3000;
const TICK_MS = 1000;

/**
 * §9 /handover/new: the buyer's QR, valid 15 minutes, with a 6-digit fallback.
 * The token lives only in this component's memory: never in the URL or storage.
 * Polls until the seller confirms, then opens the receipt.
 */
export function HandoverQr({ postId }: { postId: string }) {
  const router = useRouter();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const started = useRef(false);

  const generate = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await postJson("/api/handovers", { postId });
      if (!res.ok) {
        setError(res.data.error ?? NETWORK_ERROR);
        return;
      }
      const next = res.data as unknown as Ticket;
      // Dark on white: the most reliable contrast for phone cameras.
      setQr(await QRCode.toDataURL(next.token, {
        margin: 1, width: 640, errorCorrectionLevel: "M", color: { dark: "#1C1917", light: "#FFFFFF" },
      }));
      setTicket(next);
      setNow(new Date());
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }, [postId]);

  // One code on arrival (the ref stops React's dev double-run making two).
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void generate();
  }, [generate]);

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), TICK_MS);
    return () => clearInterval(tick);
  }, []);

  const remaining = ticket ? timeLeft(ticket.expiresAt, now) : null;
  const live = Boolean(ticket && remaining);

  useEffect(() => {
    if (!ticket || !live) return;
    const poll = setInterval(async () => {
      const res = await fetch(`/api/handovers/${ticket.id}`, { cache: "no-store" }).catch(() => null);
      const data = res?.ok ? ((await res.json()) as { confirmedAt: string | null }) : null;
      if (data?.confirmedAt) {
        clearInterval(poll);
        router.replace(`/handover/${ticket.id}`);
        router.refresh();
      }
    }, POLL_MS);
    return () => clearInterval(poll);
  }, [ticket, live, router]);

  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <div className="aspect-square w-full max-w-xs rounded border border-ink/10 bg-white p-3">
        {qr && live ? (
          // eslint-disable-next-line @next/next/no-img-element -- data: URL drawn in the browser
          <img src={qr} alt="Handover QR code" className="h-full w-full [image-rendering:pixelated]" />
        ) : (
          <div className="flex h-full items-center justify-center px-6 text-sm text-ink-soft">
            {busy ? "Making your code" : ticket ? "This code expired." : "No code yet."}
          </div>
        )}
      </div>

      {ticket && live && (
        <div className="space-y-1">
          <p className="font-mono text-[28px] tracking-[0.2em]" aria-label={`Code ${ticket.code.split("").join(" ")}`}>
            {formatCode(ticket.code)}
          </p>
          <p className="text-sm text-ink-soft">No signal? The seller can type this code instead.</p>
          <p className="font-mono text-sm text-ink-soft">Expires in {remaining}</p>
        </div>
      )}

      {error && <p role="alert" className="text-sm text-ink">{error}</p>}
      <Button variant={live ? "outline" : "primary"} onClick={generate} disabled={busy}>
        {busy ? "Making a code" : "Regenerate"}
      </Button>
    </div>
  );
}
