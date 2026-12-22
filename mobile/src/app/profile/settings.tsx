import { Linking, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { SettingsPage } from "~/components/SettingsPage";
import { SettingsGroup } from "~/components/SettingsRow";
import { SignOutButton } from "~/components/SignOutButton";
import { API_BASE } from "~/lib/api";

const openSite = (path: string) => () => void Linking.openURL(`${API_BASE}${path}`);

/**
 * §9 /profile/settings as a menu: each row opens its own page. Biometric sign-in, download
 * and delete stay on the website until the app has its own domain and release build (phase 6).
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
          { label: "Privacy", sub: "Who can message you", onPress: () => router.push("/profile/privacy") },
        ]} />
        <SettingsGroup title="On the website" rows={[
          { label: "Biometric sign-in", external: true, onPress: openSite("/profile/settings") },
          { label: "Download my data", external: true, onPress: openSite("/profile/settings") },
          { label: "Delete my account", external: true, onPress: openSite("/profile/settings") },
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
