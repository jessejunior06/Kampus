"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { postJson } from "@/lib/post-json";
import { createPasskey, supportsPasskeys, wasCancelled } from "@/lib/settings/webauthn-client";
import { ErrorLine, SettingsBlock } from "./SettingsRow";
import { useAction } from "./useAction";

export type PasskeyItem = { id: string; name: string; added: string; lastUsed: string | null };

/** §9 "Sign in with Face ID / fingerprint". Never labelled "Verified" (§10). */
export function PasskeySection({ passkeys }: { passkeys: PasskeyItem[] }) {
  const router = useRouter();
  const { busy, error, setError, run } = useAction();
  const [supported, setSupported] = useState(true);
  useEffect(() => setSupported(supportsPasskeys()), []);

  async function add() {
    const start = await run(() => postJson("/api/settings/passkeys", { step: "start" }));
    if (!start) return;
    let credential: Record<string, unknown>;
    try {
      credential = await createPasskey(start.data.options);
    } catch (err) {
      if (!wasCancelled(err)) setError("This device couldn't make a passkey. Try another browser.");
      return;
    }
    const done = await run(() =>
      postJson("/api/settings/passkeys", { step: "verify", challengeId: start.data.challengeId, credential }));
    if (done) router.refresh();
  }

  async function remove(id: string) {
    if (await run(() => postJson("/api/settings/passkeys", { id }, "DELETE"))) router.refresh();
  }

  return (
    <SettingsBlock title="Sign in with Face ID / fingerprint" id="passkeys">
      <p className="text-sm text-ink-soft">
        Use this device&apos;s screen lock instead of an email code. Each phone or laptop needs its own.
      </p>
      {passkeys.length > 0 && (
        <ul className="divide-y divide-ink/10 border-y border-ink/10">
          {passkeys.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-[15px]">{p.name}</p>
                <p className="font-mono text-xs text-ink-soft">
                  Added {p.added}{p.lastUsed ? ` · used ${p.lastUsed}` : ""}
                </p>
              </div>
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => remove(p.id)}>Remove</Button>
            </li>
          ))}
        </ul>
      )}
      {supported ? (
        <Button variant="outline" size="sm" disabled={busy} onClick={add}>
          {busy ? "Waiting for your device" : "Add this device"}
        </Button>
      ) : (
        <p className="text-sm text-ink-soft">This browser can&apos;t use passkeys. Try an up-to-date Chrome or Safari.</p>
      )}
      <ErrorLine error={error} />
    </SettingsBlock>
  );
}
