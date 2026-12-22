import { StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "~/theme";

/** §8 SectionHeader: display heading, then a dashed accent rule with the sub text. */
export function SectionHeader({ title, sub }: { title: string; sub?: string }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      <View style={styles.rule} />
      {sub && <Text style={styles.sub}>{sub}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  title: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -0.5, color: colors.ink },
  rule: { borderTopWidth: 1, borderStyle: "dashed", borderColor: "rgba(232, 93, 63, 0.5)" },
  sub: { fontFamily: fonts.sans, fontSize: 12, letterSpacing: 1.2, textTransform: "uppercase", color: colors.inkSoft, textAlign: "center" },
});
