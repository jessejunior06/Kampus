"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Turnstile } from "@/components/auth/Turnstile";
import { Button } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { INPUT_CLASS as INPUT } from "@/components/ui/Field";
import { getVisitorId } from "@/lib/fingerprint";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";
import { getPasskey, supportsPasskeys, wasCancelled } from "@/lib/settings/webauthn-client";

const MODES = ["Sign in", "Create account"] as const;
type Mode = (typeof MODES)[number];

type Props = { siteKey: string; next: string };

/** Email → code. Turnstile + blocklist run on the server (§4). */
export function LoginForm({ siteKey, next }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("Sign in");
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [widget, setWidget] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canPasskey, setCanPasskey] = useState(false);
  useEffect(() => setCanPasskey(supportsPasskeys()), []);

  async function sendCode(address: string) {
    setBusy(true);
    setError(null);
    try {
      const visitorId = await getVisitorId();
      const intent = mode === "Sign in" ? "login" : "signup";
      const res = await postJson("/api/auth/otp", { email: address, turnstileToken: token, visitorId, intent });
      if (res.ok) {
        setSentTo(address);
        setCode("");
      } else {
        setError(res.data.error ?? NETWORK_ERROR);
      }
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      // Turnstile tokens are single-use; get a fresh widget for the next send.
      setToken(null);
      setWidget((w) => w + 1);
      setBusy(false);
    }
  }

  /** Passkey sign-in (§10). Turnstile still applies, like the email code. */
  async function passkeySignIn() {
    setBusy(true);
    setError(null);
    try {
      const visitorId = await getVisitorId();
      const start = await postJson("/api/auth/passkey", { step: "start", turnstileToken: token, visitorId });
      if (!start.ok) return setError(start.data.error ?? NETWORK_ERROR);
      let credential: Record<string, unknown>;
      try {
        credential = await getPasskey(start.data.options);
      } catch (err) {
        if (!wasCancelled(err)) setError("This device has no SlydThru passkey. Sign in with an email code.");
        return;
      }
      const res = await postJson("/api/auth/passkey", { step: "verify", challengeId: start.data.challengeId, credential });
      if (!res.ok) return setError(res.data.error ?? NETWORK_ERROR);
      router.replace(res.data.next === "/" ? next : res.data.next);
      router.refresh();
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setToken(null);
      setWidget((w) => w + 1);
      setBusy(false);
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    if (!sentTo) return;
    setBusy(true);
    setError(null);
    try {
      const res = await postJson("/api/auth/verify", { email: sentTo, code });
      if (!res.ok) {
        setError(res.data.error ?? NETWORK_ERROR);
        return;
      }
      router.replace(res.data.next === "/" ? next : res.data.next);
      router.refresh();
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  const human = siteKey ? (
    <Turnstile key={widget} siteKey={siteKey} onToken={setToken} />
  ) : (
    <p className="text-sm text-ink-soft">Turnstile isn&apos;t configured. Set NEXT_PUBLIC_TURNSTILE_SITE_KEY.</p>
  );
  const errorLine = error && (
    <p role="alert" className="text-sm text-ink">
      {error}
    </p>
  );

  if (sentTo) {
    return (
      <form onSubmit={verify} className="mt-10 space-y-5">
        <div className="space-y-2">
          <h1 className="font-display text-[28px] font-extrabold tracking-tight">Check your email</h1>
          <p className="text-ink-soft">
            {mode === "Sign in"
              ? `If there's an account for ${sentTo}, we've sent it a code.`
              : `We sent a code to ${sentTo}.`}
          </p>
        </div>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Code</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            required
            className={`${INPUT} text-center font-mono text-xl tracking-[0.4em]`}
          />
        </label>
        {errorLine}
        <Button type="submit" size="lg" className="w-full" disabled={busy || code.trim().length < 6}>
          {busy ? "Checking" : "Verify"}
        </Button>
        <div className="space-y-3 border-t border-dashed border-ink/15 pt-5">
          <p className="text-sm text-ink-soft">Didn&apos;t get it? Check Promotions or spam, or send a new one.</p>
          {human}
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={busy || !token} onClick={() => sendCode(sentTo)}>
              Send a new code
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => { setSentTo(null); setError(null); }}>
              Use a different email
            </Button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void sendCode(email);
      }}
      className="mt-10 space-y-5"
    >
      <SegmentedControl options={MODES} value={mode} onChange={setMode} label="Sign in or create an account" />
      <div className="space-y-2">
        <h1 className="font-display text-[28px] font-extrabold tracking-tight">
          {mode === "Sign in" ? "Sign in" : "Join SlydThru"}
        </h1>
        <p className="text-ink-soft">
          {mode === "Sign in"
            ? "We'll email you a code. No passwords."
            : "Use an email you'll keep after graduation. You'll confirm you're a student before you sell."}
        </p>
      </div>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Email</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
          maxLength={254}
          className={INPUT}
        />
      </label>
      {human}
      {errorLine}
      <Button type="submit" size="lg" className="w-full" disabled={busy || !token || !email}>
        {busy ? "Sending" : "Send code"}
      </Button>
      {mode === "Sign in" && canPasskey && (
        <Button type="button" variant="outline" size="lg" className="w-full" disabled={busy || !token} onClick={passkeySignIn}>
          Sign in with Face ID / fingerprint
        </Button>
      )}
    </form>
  );
}
