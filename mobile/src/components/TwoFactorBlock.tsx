import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { normaliseCode } from "@/lib/auth/flow";
import { confirmTwoFactor, startTwoFactor, turnOffTwoFactor, type TotpSetup } from "~/lib/settings";
import { Button } from "./Button";
import { SettingsBlock, settingsText } from "./SettingsBlock";
import { ErrorText, TextField } from "./TextField";

/** §9 two-factor (TOTP): on for everyone who wants it, required for admins (§10). */
export function TwoFactorBlock({ on, isAdmin, onChange }: { on: boolean; isAdmin: boolean; onChange: () => void }) {
  const [setup, setSetup] = useState<TotpSetup | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true); setError(null);
    const res = await startTwoFactor();
    setBusy(false);
    if ("error" in res) return setError(res.error);
    setSetup(res);
  }

  async function confirm() {
    if (!setup) return;
    setBusy(true); setError(null);
    const failed = await confirmTwoFactor(setup.factorId, normaliseCode(code));
    setBusy(false);
    if (failed) return setError(failed);
    setSetup(null); setCode("");
    onChange();
  }

  async function turnOff() {
    setBusy(true); setError(null);
    const res = await turnOffTwoFactor();
    setBusy(false);
    if (!res.ok) return setError(res.error);
    onChange();
  }

  return (
    <SettingsBlock title="Two-factor authentication">
      {on ? (
        <>
          <Text style={settingsText.note}>On. Each new sign-in asks for a code from your authenticator app.</Text>
          {isAdmin ? <Text style={settingsText.note}>Admin accounts must keep it on.</Text>
            : <Button label={busy ? "Turning off" : "Turn off"} variant="outline" disabled={busy} onPress={turnOff} />}
        </>
      ) : setup ? (
        <View style={{ gap: 12 }}>
          <Text style={settingsText.note}>Add SlydThru to an authenticator app, such as Google Authenticator or 1Password.</Text>
          <Button label="Open authenticator app" variant="outline" onPress={() => void Linking.openURL(setup.uri).catch(() => undefined)} />
          <Text style={settingsText.note}>
            Or enter this key: <Text selectable style={settingsText.mono}>{setup.secret}</Text>
          </Text>
          <TextField label="6-digit code from the app" value={code} onChangeText={setCode} keyboardType="number-pad"
            maxLength={7} mono autoComplete="one-time-code" textContentType="oneTimeCode" />
          <Button label={busy ? "Checking" : "Confirm"} disabled={busy || normaliseCode(code).length !== 6} onPress={confirm} />
        </View>
      ) : (
        <>
          <Text style={settingsText.note}>Off. Turn it on and signing in also needs a 6-digit code from an app on your phone.</Text>
          <Button label={busy ? "Starting" : "Set up authenticator"} disabled={busy} onPress={start} />
        </>
      )}
      <ErrorText>{error}</ErrorText>
    </SettingsBlock>
  );
}
