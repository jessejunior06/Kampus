import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { PLATFORM_LABEL, socialLabel, type Platform } from "@/lib/profile/socials";
import type { SocialLink } from "~/lib/types";
import { colors, fonts, radius } from "~/theme";

const label = (p: string) => PLATFORM_LABEL[p as Platform] ?? p;

/** Links someone chose to share with you (socials_read RLS decides which). Links are in indigo (§8). */
export function SocialLinks({ links }: { links: SocialLink[] }) {
  return (
    <View style={styles.list}>
      {links.map((l, i) => (
        <Pressable key={l.platform} onPress={() => void Linking.openURL(l.url)} style={[styles.row, i > 0 && styles.divider]}
          accessibilityRole="link" accessibilityLabel={`${label(l.platform)}: ${socialLabel(l.url)}`}>
          <Text style={styles.platform}>{label(l.platform)}</Text>
          <Text style={styles.link} numberOfLines={1}>{socialLabel(l.url)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.card },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12, padding: 14 },
  divider: { borderTopWidth: 1, borderColor: colors.line },
  platform: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink },
  link: { flexShrink: 1, fontFamily: fonts.sans, fontSize: 15, color: colors.indigo, textDecorationLine: "underline" },
});
