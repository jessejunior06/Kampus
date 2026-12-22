import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { Profile } from "~/lib/types";
import { colors, fonts } from "~/theme";
import { Avatar } from "./Avatar";
import { TierBadge } from "./TierBadge";

/** §9 profile top: photo, name, @username, campus · member since, tier badge, rating, bio. */
export function ProfileHeader({ profile, rating, actions }: { profile: Profile; rating: string | null; actions?: ReactNode }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <Avatar name={profile.name} src={profile.avatarUrl} size="lg" />
        <View style={styles.text}>
          <Text style={styles.name} accessibilityRole="header">{profile.name}</Text>
          {profile.username && <Text style={styles.soft}>@{profile.username}</Text>}
          <Text style={styles.small}>{profile.campus} · member since {profile.memberSince}</Text>
          <View style={styles.badges}>
            <TierBadge tier={profile.tier} handovers={profile.handovers} />
            {rating && <Text style={styles.rating} accessibilityLabel={`Rating ${rating}`}>★ {rating}</Text>}
          </View>
        </View>
        {actions}
      </View>
      {profile.bio && <Text style={styles.bio}>{profile.bio}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  top: { flexDirection: "row", alignItems: "flex-start", gap: 16 },
  text: { flex: 1, minWidth: 0, gap: 4 },
  name: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, letterSpacing: -0.5, color: colors.ink },
  soft: { fontFamily: fonts.sans, fontSize: 15, color: colors.inkSoft },
  small: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkSoft },
  badges: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, marginTop: 2 },
  rating: { fontFamily: fonts.mono, fontSize: 14, color: colors.ink },
  bio: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 23, color: colors.ink },
});
