import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { stars } from "@/lib/reviews/input";
import type { Review } from "~/lib/types";
import { colors, fonts, radius } from "~/theme";
import { Avatar } from "./Avatar";
import { SafetyMenu } from "./SafetyMenu";
import { SectionHeader } from "./SectionHeader";

/** A profile's newest reviews (migration 28). Others' reviews can be reported. */
export function Reviews({ reviews, viewerId }: { reviews: Review[]; viewerId: string | null }) {
  if (reviews.length === 0) return null;
  return (
    <View style={styles.wrap}>
      <SectionHeader title="Reviews" sub="only from confirmed handovers" />
      <View style={styles.list}>
        {reviews.map((r, i) => (
          <View key={r.id} style={[styles.item, i > 0 && styles.divider]}>
            <View style={styles.main}>
              <View style={styles.row}>
                <Text style={styles.stars} accessibilityLabel={`${r.rating} out of 5`}>{stars(r.rating)}</Text>
                <Text style={styles.role}>{r.role === "buyer" ? "as buyer" : "as seller"}</Text>
              </View>
              {r.body && <Text style={styles.body}>{r.body}</Text>}
              <Pressable onPress={() => router.push({ pathname: "/profile/[id]", params: { id: r.reviewerId } })} style={styles.row} accessibilityRole="link">
                <Avatar name={r.reviewerName} src={r.avatarUrl} size="sm" />
                <Text style={styles.role}>{r.reviewerName}</Text>
              </Pressable>
            </View>
            {r.reviewerId !== viewerId && <SafetyMenu report={{ targetType: "review", targetId: r.id }} />}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  list: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.card },
  item: { flexDirection: "row", gap: 12, padding: 16 },
  divider: { borderTopWidth: 1, borderColor: colors.line },
  main: { flex: 1, gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  stars: { fontFamily: fonts.mono, fontSize: 14, letterSpacing: 1.4, color: colors.ink },
  role: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
  body: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.ink },
});
