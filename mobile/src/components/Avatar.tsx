import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "~/theme";

const SIZES = { sm: 32, md: 36, lg: 64 } as const;

/** A person's photo (migration 23), or the first letter of their name on ink/5. */
export function Avatar({ name, src, size = "md" }: { name: string; src?: string; size?: keyof typeof SIZES }) {
  const edge = SIZES[size];
  const box = { width: edge, height: edge, borderRadius: edge / 2 };
  if (src) return <Image source={src} style={[styles.base, box]} accessibilityLabel={name} />;
  return (
    <View style={[styles.base, styles.fallback, box]} accessibilityLabel={name}>
      <Text style={[styles.letter, { fontSize: edge * 0.42 }]}>{name.trim().charAt(0).toUpperCase() || "?"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderWidth: 1, borderColor: colors.line, overflow: "hidden" },
  fallback: { backgroundColor: colors.wash, alignItems: "center", justifyContent: "center" },
  letter: { fontFamily: fonts.sansMedium, color: colors.ink },
});
