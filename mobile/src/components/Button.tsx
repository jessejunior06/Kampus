import { Pressable, StyleSheet, Text, type PressableProps } from "react-native";
import { colors, fonts, radius } from "~/theme";

type Variant = "primary" | "accent" | "outline" | "ghost";
type Props = Omit<PressableProps, "children"> & { label: string; variant?: Variant };

/** §8 Button: pill-shaped; primary is dark; disabled is ink/20. No shadows. */
export function Button({ label, variant = "primary", disabled, style, ...rest }: Props) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled}
      style={(state) => [styles.base, disabled ? styles.disabled : styles[variant],
        state.pressed && !disabled && styles.pressed, typeof style === "function" ? style(state) : style]}
      {...rest}>
      <Text style={[styles.label, (variant === "outline" || variant === "ghost") && !disabled && styles.inkLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 44, borderRadius: radius.pill, paddingHorizontal: 20, alignItems: "center", justifyContent: "center" },
  primary: { backgroundColor: colors.ink },
  accent: { backgroundColor: colors.accent },
  outline: { borderWidth: 1, borderColor: "rgba(28, 25, 23, 0.2)" },
  ghost: {},
  disabled: { backgroundColor: "rgba(28, 25, 23, 0.2)" },
  pressed: { opacity: 0.9 },
  label: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.paper },
  inkLabel: { color: colors.ink },
});
