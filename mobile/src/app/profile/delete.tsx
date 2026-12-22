import { useState } from "react";
import { Text } from "react-native";
import { router } from "expo-router";
import { GRACE_DAYS, isDeleteConfirmation } from "@/lib/account/deletion";
import { Button } from "~/components/Button";
import { settingsText } from "~/components/SettingsBlock";
import { SettingsPage } from "~/components/SettingsPage";
import { ErrorText, TextField } from "~/components/TextField";
import { postJson } from "~/lib/api";
import { stopPush } from "~/lib/push";
import { supabase } from "~/lib/supabase";

/**
 * §9 "Delete my account — 30-day grace, Type DELETE to confirm", in the app as Apple requires.
 * The server hides the account and signs out every device; signing in within 30 days offers a restore.
 */
export default function DeleteAccount() {
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true); setError(null);
    // While still signed in: stop this phone getting pushes for the closed account.
    await stopPush().catch(() => undefined);
    const res = await postJson("/api/account/delete", { confirm });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    await supabase.auth.signOut({ scope: "local" });
    router.replace("/sign-in");
  }

  return (
    <SettingsPage title="Delete my account" back="Settings">
      <Text style={settingsText.body}>
        Your profile, posts and comments disappear now and every device is logged out. Sign in within {GRACE_DAYS} days to
        undo it. After that, everything is deleted for good.
      </Text>
      <TextField label="Type DELETE to confirm" value={confirm} onChangeText={setConfirm}
        autoCapitalize="characters" autoCorrect={false} autoComplete="off" />
      <ErrorText>{error}</ErrorText>
      <Button label={busy ? "Deleting" : "Delete my account"} disabled={busy || !isDeleteConfirmation(confirm)} onPress={remove} />
    </SettingsPage>
  );
}
