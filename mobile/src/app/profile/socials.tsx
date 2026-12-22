import { Text } from "react-native";
import { SocialLinksEditor } from "~/components/ProfileEditor";
import { settingsText } from "~/components/SettingsBlock";
import { SettingsPage } from "~/components/SettingsPage";
import { useOwnProfile } from "~/lib/use-own-profile";

/** Settings → Social links: 5 platforms, each Nobody / After request / Everyone (§9, socials_read RLS). */
export default function Socials() {
  const { data, error } = useOwnProfile();
  return (
    <SettingsPage title="Social links" back="Settings" loading={!data} error={error}>
      <Text style={settingsText.note}>
        Each link starts hidden. &ldquo;After request&rdquo; shows it to people once you&apos;ve accepted their message request, or they&apos;ve accepted yours.
      </Text>
      {data && <SocialLinksEditor links={data.links} />}
    </SettingsPage>
  );
}
