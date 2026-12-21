import { StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius } from "~/theme";

const SIZES = { sm: 12, md: 14, lg: 18 } as const;

/** §8 PriceTag: orange outline, faint orange fill, small dot, mono price. */
export function PriceTag({ price, size = "md" }: { price: number; size?: keyof typeof SIZES }) {
  return (
    <View style={styles.tag} accessibilityLabel={`Price GH₵ ${price}`}>
      <View style={styles.dot} />
      <Text style={[styles.text, { fontSize: SIZES[size] }]}>GH₵ {price.toLocaleString()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 8,
    borderWidth: 1, borderColor: "rgba(232, 93, 63, 0.4)", backgroundColor: "rgba(232, 93, 63, 0.06)",
    borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  text: { fontFamily: fonts.mono, color: colors.ink },
});
