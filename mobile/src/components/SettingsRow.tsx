import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronRight, ExternalLink } from "lucide-react-native";
import { colors, fonts, radius } from "~/theme";

type Row = { label: string; sub?: string; onPress: () => void; external?: boolean };

/** A group of tappable rows, each opening a page (or the website, marked with an arrow out). */
export function SettingsGroup({ title, rows }: { title?: string; rows: Row[] }) {
  return (
    <View style={styles.group}>
      {title && <Text style={styles.heading}>{title.toUpperCase()}</Text>}
      <View style={styles.card}>
        {rows.map((r, i) => (
          <Pressable key={r.label} onPress={r.onPress} accessibilityRole={r.external ? "link" : "button"}
            style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && styles.pressed]}>
            <View style={styles.text}>
              <Text style={styles.label}>{r.label}</Text>
              {r.sub && <Text style={styles.sub} numberOfLines={1}>{r.sub}</Text>}
            </View>
            {r.external ? <ExternalLink size={18} color={colors.inkSoft} strokeWidth={1.8} />
              : <ChevronRight size={20} color={colors.inkSoft} strokeWidth={1.8} />}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  heading: { fontFamily: fonts.sansMedium, fontSize: 12, letterSpacing: 1.2, color: colors.inkSoft, paddingHorizontal: 4 },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.card },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingHorizontal: 16, paddingVertical: 10 },
  divider: { borderTopWidth: 1, borderColor: colors.line },
  pressed: { backgroundColor: "rgba(28, 25, 23, 0.05)" },
  text: { flex: 1, minWidth: 0, gap: 2 },
  label: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink },
  sub: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
});
