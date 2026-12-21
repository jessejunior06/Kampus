import { useState } from "react";
import { router } from "expo-router";
import { Button } from "~/components/Button";
import { Screen } from "~/components/Screen";
import { SignOutButton } from "~/components/SignOutButton";
import { ErrorText, TextField } from "~/components/TextField";
import { postJson } from "~/lib/api";
import { checkUsername, USERNAME_HINT } from "@/lib/profile/username";

/** Accounts made before usernames pick one, once (§5 usernames). */
export default function PickUsername() {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const checked = checkUsername(value);
    if (!checked.ok) return setError(checked.error);
    setBusy(true);
    setError(null);
    const res = await postJson("/api/profile/username", { username: checked.username }, "PUT");
    setBusy(false);
    if (!res.ok) return setError(res.error);
    router.replace("/home");
  }

  return (
    <Screen title="Pick a username"
      sub="Students can now find each other by username. Pick one so friends and buyers can search for you.">
      <TextField label="Username" hint={USERNAME_HINT} value={value} onChangeText={setValue}
        autoCapitalize="none" autoCorrect={false} maxLength={20} />
      <ErrorText>{error}</ErrorText>
      <Button label={busy ? "Saving" : "Save username"} disabled={busy || !value.trim()} onPress={save} />
      <SignOutButton />
    </Screen>
  );
}
