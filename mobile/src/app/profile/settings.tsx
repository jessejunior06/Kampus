import { Linking, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { GRACE_DAYS } from "@/lib/account/deletion";
import { SettingsPage } from "~/components/SettingsPage";
import { SettingsGroup } from "~/components/SettingsRow";
import { SignOutButton } from "~/components/SignOutButton";
import { API_BASE } from "~/lib/api";

const openSite = (path: string) => () => void Linking.openURL(`${API_BASE}${path}`);

/**
 * §9 /profile/settings as a menu: each row opens its own page. Biometric sign-in (passkeys need
 * the app linked to a real domain) and downloading your data stay on the website for now.
 */
export default function Settings() {
  return (
    <SettingsPage title="Settings" back="Profile">
      <View style={styles.groups}>
        <SettingsGroup title="Your profile" rows={[
          { label: "Edit profile", sub: "Photo, bio and @username", onPress: () => router.push("/profile/edit") },
          { label: "Social links", sub: "WhatsApp, Instagram and more, and who sees them", onPress: () => router.push("/profile/socials") },
          { label: "Alerts", sub: "Saved searches and price drops", onPress: () => router.push("/profile/alerts") },
        ]} />
        <SettingsGroup title="Account" rows={[
          { label: "Security", sub: "Two-factor and signed-in devices", onPress: () => router.push("/profile/security") },
          { label: "Notifications", sub: "Buzz this phone for messages and more", onPress: () => router.push("/profile/notifications") },
          { label: "Privacy", sub: "Who can message you", onPress: () => router.push("/profile/privacy") },
          { label: "Delete my account", sub: `Undo by signing in within ${GRACE_DAYS} days`, onPress: () => router.push("/profile/delete") },
        ]} />
        <SettingsGroup title="On the website" rows={[
          { label: "Biometric sign-in", external: true, onPress: openSite("/profile/settings") },
          { label: "Download my data", external: true, onPress: openSite("/profile/settings") },
        ]} />
        <SettingsGroup rows={[
          { label: "Terms of Service", external: true, onPress: openSite("/terms") },
          { label: "Privacy Policy", external: true, onPress: openSite("/privacy") },
        ]} />
        <SignOutButton />
      </View>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({ groups: { gap: 24 } });
