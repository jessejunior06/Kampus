import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { checkUsername, USERNAME_CHANGE_DAYS, USERNAME_HINT } from "@/lib/profile/username";
import { changeUsername, logoutAll, revokeSession, type Settings } from "~/lib/settings";
import { stopPush } from "~/lib/push";
import { supabase } from "~/lib/supabase";
import { colors, fonts } from "~/theme";
import { Button } from "./Button";
import { SettingsBlock, settingsText } from "./SettingsBlock";
import { ErrorText, TextField } from "./TextField";

const formatDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** §9 username: change it at most once every 30 days. */
export function UsernameBlock({ initial, nextChange, onSaved }: { initial: string | null; nextChange: string | null; onSaved: () => void }) {
  const [value, setValue] = useState(initial ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locked = nextChange !== null;

  async function save() {
    const checked = checkUsername(value);
    if (!checked.ok) return setError(checked.error);
    setBusy(true); setError(null);
    const res = await changeUsername(checked.username);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    onSaved();
  }

  const hint = locked ? `You can change it again on ${formatDate(nextChange)}.`
    : `${USERNAME_HINT} You can change it once every ${USERNAME_CHANGE_DAYS} days.`;
  return (
    <SettingsBlock title="Username">
      <TextField label="Username" value={value} onChangeText={(t) => setValue(t.toLowerCase())} editable={!locked && !busy}
        autoCapitalize="none" autoCorrect={false} maxLength={20} hint={hint} />
      <ErrorText>{error}</ErrorText>
      {!locked && <Button label={busy ? "Saving" : "Save username"} disabled={busy || value.trim() === (initial ?? "")} onPress={save} />}
    </SettingsBlock>
  );
}

/** §9 active sessions: device list and "Log out all devices" (§10). */
export function SessionsBlock({ sessions, onChange }: { sessions: Settings["sessions"]; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function revoke(id: string) {
    setBusy(true); setError(null);
    const res = await revokeSession(id);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    onChange();
  }

  async function everywhere() {
    setBusy(true); setError(null);
    // Stop this phone's pushes while the session still works.
    await stopPush().catch(() => undefined);
    const res = await logoutAll();
    setBusy(false);
    if (!res.ok) return setError(res.error);
    // Every session ended on the server, this phone's included (§10): forget it here too.
    await supabase.auth.signOut({ scope: "local" });
    router.replace("/sign-in");
  }

  return (
    <SettingsBlock title="Active sessions">
      {sessions.map((s) => (
        <View key={s.id} style={styles.session}>
          <View style={styles.grow}>
            <Text style={settingsText.body}>{s.device}</Text>
            <Text style={styles.mono}>{s.isCurrent ? "This device" : `Active ${s.lastActive}`}</Text>
          </View>
          {!s.isCurrent && <Button label="Log out" variant="ghost" disabled={busy} onPress={() => revoke(s.id)} />}
        </View>
      ))}
      <Text style={settingsText.note}>A device you log out may stay signed in for up to an hour.</Text>
      <ErrorText>{error}</ErrorText>
      <Button label="Log out all devices" variant="outline" disabled={busy} onPress={everywhere} />
    </SettingsBlock>
  );
}

const styles = StyleSheet.create({
  session: { flexDirection: "row", alignItems: "center", gap: 10 },
  grow: { flex: 1, minWidth: 0 },
  mono: { fontFamily: fonts.mono, fontSize: 12, color: colors.inkSoft },
});
