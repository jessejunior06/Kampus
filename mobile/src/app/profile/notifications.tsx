import { useCallback, useState } from "react";
import { Linking, Text } from "react-native";
import { useFocusEffect } from "expo-router";
import { Button } from "~/components/Button";
import { SettingsBlock, settingsText } from "~/components/SettingsBlock";
import { SettingsPage } from "~/components/SettingsPage";
import { ErrorText } from "~/components/TextField";
import { pushState, startPush, stopPush, type PushState } from "~/lib/push";

const STATUS: Record<PushState, string> = {
  on: "On for this phone.",
  off: "Off for this phone.",
  blocked: "Notifications are blocked. Allow them for SlydThru in your phone's Settings, then come back.",
  unavailable: "Notifications arrive in the installed SlydThru app. The Expo Go test app can't receive them.",
};

/**
 * Settings → Notifications (mobile plan phase 6): messages, requests, adds, handovers, ID review,
 * and the bell lines the website also pushes (CLAUDE.md /notifications). Never what anyone wrote.
 */
export default function NotificationSettings() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useFocusEffect(useCallback(() => { void pushState().then(setState); }, []));

  async function turnOn() {
    setBusy(true); setError(null);
    const res = await startPush();
    setBusy(false);
    setState(res.state);
    if (res.error) setError(res.error);
  }

  async function turnOff() {
    setBusy(true); setError(null);
    await stopPush();
    setBusy(false);
    setState("off");
  }

  return (
    <SettingsPage title="Notifications" back="Settings" loading={!state}>
      <SettingsBlock title="Know when someone messages you">
        <Text style={settingsText.note}>
          Messages, requests, adds, handovers, ID review, comments and likes on your posts, alerts and price drops.
          Notifications say who it&apos;s from, never what they wrote.
        </Text>
        {state && <Text style={settingsText.body}>{STATUS[state]}</Text>}
        {state === "off" && <Button label={busy ? "Turning on" : "Turn on"} disabled={busy} onPress={turnOn} />}
        {state === "on" && <Button label={busy ? "Turning off" : "Turn off"} variant="outline" disabled={busy} onPress={turnOff} />}
        {state === "blocked" && <Button label="Open phone settings" variant="outline" onPress={() => void Linking.openSettings()} />}
        <ErrorText>{error}</ErrorText>
      </SettingsBlock>
    </SettingsPage>
  );
}
