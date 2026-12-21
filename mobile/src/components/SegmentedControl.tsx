import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius } from "~/theme";

type Props<T extends string> = { options: readonly T[]; value: T; onChange: (value: T) => void };

/** §8 SegmentedControl: pill container in ink/5, dark active segment. */
export function SegmentedControl<T extends string>({ options, value, onChange }: Props<T>) {
  return (
    <View style={styles.wrap} accessibilityRole="tablist">
      {options.map((option) => {
        const active = option === value;
        return (
          <Pressable key={option} accessibilityRole="tab" accessibilityState={{ selected: active }}
            onPress={() => onChange(option)} style={[styles.segment, active && styles.active]}>
            <Text style={[styles.label, active && styles.activeLabel]}>{option}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", backgroundColor: colors.wash, borderRadius: radius.pill, padding: 4 },
  segment: { flex: 1, minHeight: 40, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  active: { backgroundColor: colors.ink },
  label: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink },
  activeLabel: { color: colors.paper },
});
