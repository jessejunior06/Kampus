import { StyleSheet, Text } from "react-native";
import { isBoardKind, type PostKind } from "@/lib/posts/input";
import { budgetLabel } from "@/lib/wanted/budget";
import { colors, fonts } from "~/theme";
import { PriceTag } from "./PriceTag";

/** The price as the website shows it: PriceTag for sale, a plain budget for "Looking for", nothing on the board. */
export function PriceLine({ price, kind, size }: { price: number | null; kind?: PostKind; size?: "sm" | "md" | "lg" }) {
  if (kind && isBoardKind(kind)) return null;
  if (kind === "wanted") return <Text style={styles.budget}>{budgetLabel(price)}</Text>;
  if (price === null) return <Text style={styles.ask}>Ask for price</Text>;
  return <PriceTag price={price} size={size} />;
}

const styles = StyleSheet.create({
  budget: { fontFamily: fonts.mono, fontSize: 14, color: colors.ink },
  ask: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkSoft },
});
