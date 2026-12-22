import { Text } from "react-native";
import { settingsText } from "~/components/SettingsBlock";
import { SettingsPage } from "~/components/SettingsPage";

/** Settings → Privacy: who can message me (informational in the MVP, §9). */
export default function Privacy() {
  return (
    <SettingsPage title="Privacy" back="Settings">
      <Text style={settingsText.body}>
        Anyone signed in can send you a message request. New accounts wait 24 hours before they can send one, and you choose
        whether to accept. Friends (people who&apos;ve added each other) can chat without a request.
      </Text>
      <Text style={settingsText.note}>This can&apos;t be changed yet.</Text>
    </SettingsPage>
  );
}
