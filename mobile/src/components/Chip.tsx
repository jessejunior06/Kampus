import { Pressable, StyleSheet, Text } from "react-native";
import { colors, fonts, radius } from "~/theme";

type Props = { label: string; active?: boolean; onPress?: () => void; tone?: "plain" | "accent" | "choice" };

/** A small 8px-radius chip. Active filter chips are the screen's one accent moment (§8); form choices ("choice") go dark. */
export function Chip({ label, active = false, onPress, tone = "plain" }: Props) {
  const body = <Text style={[styles.label, active && styles.activeLabel]}>{label}</Text>;
  const choice = tone === "choice";
  const style = [styles.chip, tone === "accent" && styles.accentBorder, active && (choice ? styles.chosen : styles.active)];
  if (!onPress) return <Text style={[style, styles.label]}>{label}</Text>;
  return (
    <Pressable onPress={onPress} accessibilityRole={choice ? "radio" : "button"} accessibilityState={choice ? { checked: active } : { selected: active }} style={style}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 6, alignSelf: "flex-start" },
  accentBorder: { borderColor: "rgba(232, 93, 63, 0.4)" },
  active: { backgroundColor: colors.accent, borderColor: colors.accent },
  chosen: { backgroundColor: colors.ink, borderColor: colors.ink },
  label: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  activeLabel: { color: colors.paper },
});
