import { StyleSheet, Text, View } from "react-native";
import { UsernameBlock } from "~/components/AccountBlocks";
import { Avatar } from "~/components/Avatar";
import { AvatarEditor, BioEditor } from "~/components/ProfileEditor";
import { SettingsBlock, settingsText } from "~/components/SettingsBlock";
import { SettingsPage } from "~/components/SettingsPage";
import { useOwnProfile } from "~/lib/use-own-profile";
import { useSettings } from "~/lib/use-settings";

/** Settings → Edit profile: photo (migration 23), bio, @username (30-day rule). */
export default function EditProfile() {
  const own = useOwnProfile();
  const settings = useSettings();
  const profile = own.data?.profile;
  return (
    <SettingsPage title="Edit profile" back="Settings" loading={!profile || !settings.data} error={own.error ?? settings.error}>
      {profile && settings.data && (
        <View style={styles.stack}>
          <SettingsBlock title="Photo">
            <View style={styles.photo}>
              <Avatar name={profile.name} src={profile.avatarUrl} size="lg" />
              <AvatarEditor hasPhoto={Boolean(profile.avatarUrl)} onChange={() => void own.reload()} />
            </View>
          </SettingsBlock>
          <SettingsBlock title="Bio">
            {profile.bio && <Text style={settingsText.body}>{profile.bio}</Text>}
            <BioEditor key={profile.bio ?? ""} initial={profile.bio} onChange={() => void own.reload()} />
          </SettingsBlock>
          <UsernameBlock key={settings.data.username ?? ""} initial={settings.data.username}
            nextChange={settings.data.nextUsernameChange} onSaved={settings.reload} />
        </View>
      )}
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  photo: { flexDirection: "row", alignItems: "center", gap: 16 },
});
