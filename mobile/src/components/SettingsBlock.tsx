import { StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius } from "~/theme";

/** One section of Settings: a heading, then its content, in a bordered card. */
export function SettingsBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.block}>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      {children}
    </View>
  );
}

export const settingsText = StyleSheet.create({
  note: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
  body: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.ink },
  mono: { fontFamily: fonts.mono, fontSize: 13, color: colors.ink },
});

const styles = StyleSheet.create({
  block: { gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, padding: 16 },
  title: { fontFamily: fonts.sansBold, fontSize: 17, color: colors.ink },
});
