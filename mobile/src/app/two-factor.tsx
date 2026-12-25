import { useState } from "react";
import { router } from "expo-router";
import { Button } from "~/components/Button";
import { Screen } from "~/components/Screen";
import { SignOutButton } from "~/components/SignOutButton";
import { ErrorText, TextField } from "~/components/TextField";
import { NETWORK_ERROR } from "~/lib/api";
import { supabase } from "~/lib/supabase";
import { normaliseCode } from "@/lib/auth/flow";

const BAD_CODE = "That code didn't work. Check your authenticator app and try again.";

/** §10 2FA: an account with an authenticator enters its code before using the app. */
export default function TwoFactor() {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function verify() {
    setBusy(true);
    setError(null);
    try {
      const { data, error: listError } = await supabase.auth.mfa.listFactors();
      const factor = data?.totp.find((f) => f.status === "verified");
      if (listError || !factor) return setError(NETWORK_ERROR);
      // Supabase checks the code and upgrades this phone's session; it rate-limits tries itself.
      const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: normaliseCode(code) });
      if (verifyError) return setError(BAD_CODE);
      router.replace("/");
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Enter your code" sub="Open your authenticator app and type the 6-digit code for SlydThru.">
      <TextField label="Code" value={code} onChangeText={setCode} keyboardType="number-pad"
        textContentType="oneTimeCode" maxLength={8} mono />
      <ErrorText>{error}</ErrorText>
      <Button label={busy ? "Checking" : "Continue"} disabled={busy || code.trim().length < 6} onPress={verify} />
      <SignOutButton />
    </Screen>
  );
}
