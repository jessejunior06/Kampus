"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, INPUT_CLASS } from "@/components/ui/Field";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";

type Setup = { qr: string; secret: string };

type Props = {
  /** Already has an authenticator: just ask for a code. */
  enrolled: boolean;
  /** /api/admin/mfa or /api/auth/mfa: both take { step: "enroll" } and { step: "verify", code }. */
  endpoint: string;
  /** Where to go after a good code, unless the server says otherwise. */
  next?: string;
  /** Shown above the setup button. */
  intro?: string;
  /** Instead of navigating, e.g. to refresh a settings section. */
  onDone?: () => void;
};

/** Authenticator-app codes (TOTP): set up once by scanning a QR, then a 6-digit code. */
export function TotpForm({ enrolled, endpoint, next = "/", intro, onDone }: Props) {
  const router = useRouter();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function call(body: unknown) {
    setBusy(true);
    setError(null);
    try {
      return await postJson(endpoint, body);
    } catch {
      setError(NETWORK_ERROR);
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function startSetup() {
    const res = await call({ step: "enroll" });
    if (!res) return;
    if (!res.ok) return setError(res.data.error ?? NETWORK_ERROR);
    setSetup({ qr: res.data.qr, secret: res.data.secret });
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    const res = await call({ step: "verify", code });
    if (!res) return;
    if (!res.ok) return setError(res.data.error ?? NETWORK_ERROR);
    if (onDone) return onDone();
    router.replace(res.data.next ?? next);
    router.refresh();
  }

  if (!enrolled && !setup) {
    return (
      <div className="space-y-4">
        {intro && <p className="text-ink-soft">{intro}</p>}
        {error && <p role="alert" className="text-sm text-ink">{error}</p>}
        <Button onClick={startSetup} disabled={busy}>{busy ? "Starting" : "Set up authenticator"}</Button>
      </div>
    );
  }

  return (
    <form onSubmit={verify} className="space-y-5">
      {setup && (
        <div className="space-y-3">
          <p className="text-ink-soft">Scan this with an authenticator app, such as Google Authenticator or 1Password.</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- data: SVG from Supabase */}
          <img src={setup.qr} alt="Authenticator QR code" className="h-48 w-48 rounded-sm border border-ink/10 bg-white p-2" />
          <p className="text-sm text-ink-soft">
            Can&apos;t scan? Enter this key: <span className="break-all font-mono text-ink">{setup.secret}</span>
          </p>
        </div>
      )}
      <Field label="6-digit code">
        <input
          className={`${INPUT_CLASS} font-mono tracking-[0.3em]`}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoFocus
        />
      </Field>
      {error && <p role="alert" className="text-sm text-ink">{error}</p>}
      <Button type="submit" disabled={busy || code.replace(/\s/g, "").length !== 6}>
        {busy ? "Checking" : "Confirm"}
      </Button>
    </form>
  );
}
