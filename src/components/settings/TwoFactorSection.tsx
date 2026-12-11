"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { TotpForm } from "@/components/auth/TotpForm";
import { Button } from "@/components/ui/Button";
import { postJson } from "@/lib/post-json";
import { ErrorLine, SettingsBlock } from "./SettingsRow";
import { useAction } from "./useAction";

type Props = { enabled: boolean; isAdmin: boolean };

/** §9 Two-factor authentication — TOTP, optional for students, mandatory for admins (§10). */
export function TwoFactorSection({ enabled, isAdmin }: Props) {
  const router = useRouter();
  const { busy, error, run } = useAction();
  const [settingUp, setSettingUp] = useState(false);

  async function turnOff() {
    if (await run(() => postJson("/api/auth/mfa", {}, "DELETE"))) router.refresh();
  }

  return (
    <SettingsBlock title="Two-factor authentication" id="two-factor">
      {enabled ? (
        <>
          <p className="text-sm text-ink-soft">On. Each new sign-in asks for a code from your authenticator app.</p>
          {isAdmin ? (
            <p className="text-sm text-ink-soft">Admin accounts must keep it on.</p>
          ) : (
            <Button variant="outline" size="sm" disabled={busy} onClick={turnOff}>
              {busy ? "Turning off" : "Turn off"}
            </Button>
          )}
          <ErrorLine error={error} />
        </>
      ) : settingUp ? (
        <TotpForm enrolled={false} endpoint="/api/auth/mfa" onDone={() => { setSettingUp(false); router.refresh(); }} />
      ) : (
        <>
          <p className="text-sm text-ink-soft">
            Off. Turn it on and signing in also needs a 6-digit code from an app on your phone.
          </p>
          <Button variant="outline" size="sm" onClick={() => setSettingUp(true)}>Turn on</Button>
        </>
      )}
    </SettingsBlock>
  );
}
