import { StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { colors, fonts, radius } from "~/theme";

type Props = TextInputProps & { label: string; hint?: string; mono?: boolean };

/** §8 input: 8px radius, ink/10 border, label above, optional hint below. */
export function TextField({ label, hint, mono, style, multiline, ...rest }: Props) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="rgba(87, 83, 78, 0.6)"
        multiline={multiline}
        style={[styles.input, mono && styles.mono, multiline && styles.multiline, style]}
        {...rest}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

/** An error line under a form (no red: ink, as on the website). */
export function ErrorText({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <Text accessibilityRole="alert" style={styles.error}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  input: {
    minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm,
    paddingHorizontal: 14, fontFamily: fonts.sans, fontSize: 16, color: colors.ink, backgroundColor: colors.paper,
  },
  mono: { fontFamily: fonts.mono, letterSpacing: 2 },
  multiline: { minHeight: 120, paddingTop: 12, textAlignVertical: "top" },
  hint: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
  error: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink },
});
