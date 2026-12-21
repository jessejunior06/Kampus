import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius } from "~/theme";

type Choice = { id: string; label: string };
type Props = { label: string; choices: Choice[]; value: string; onChange: (id: string) => void };

/** A short single-choice list (campuses): chips at 8px radius, the chosen one dark. */
export function ChoiceList({ label, choices, value, onChange }: Props) {
  return (
    <View style={styles.field} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.list}>
        {choices.map((c) => {
          const chosen = c.id === value;
          return (
            <Pressable key={c.id} accessibilityRole="radio" accessibilityState={{ checked: chosen }}
              onPress={() => onChange(c.id)} style={[styles.chip, chosen && styles.chosen]}>
              <Text style={[styles.text, chosen && styles.chosenText]}>{c.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  list: { gap: 8 },
  chip: { minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, paddingHorizontal: 14, justifyContent: "center" },
  chosen: { backgroundColor: colors.ink, borderColor: colors.ink },
  text: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink },
  chosenText: { color: colors.paper },
});
