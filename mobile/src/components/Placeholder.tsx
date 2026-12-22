import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, StyleSheet, View } from "react-native";
import { colors, radius } from "~/theme";

/** §8 loading placeholders: grey shapes, a screen-reader label, a gentle pulse unless motion is reduced. */
export function Placeholder({ label, shape = "feed" }: { label: string; shape?: "feed" | "grid" | "page" }) {
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (reduced) return;
      loop = Animated.loop(Animated.sequence([
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]));
      loop.start();
    });
    return () => loop?.stop();
  }, [opacity]);

  const block = (style: object, key: number) => <View key={key} style={[styles.shape, style]} />;
  return (
    <Animated.View style={[styles.wrap, { opacity }]} accessible accessibilityRole="progressbar" accessibilityLabel={label}>
      {shape === "grid"
        ? [0, 1].map((r) => <View key={r} style={styles.row}>{[0, 1].map((c) => block(styles.tile, c))}</View>)
        : [0, 1].map((i) => (
          <View key={i} style={styles.card}>
            {block(styles.line, 0)}
            {block(styles.square, 1)}
            {block(styles.title, 2)}
          </View>
        ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 24 },
  shape: { backgroundColor: "rgba(28, 25, 23, 0.07)", borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm },
  card: { gap: 12 },
  line: { height: 36, width: "60%" },
  square: { aspectRatio: 1, borderRadius: radius.card },
  title: { height: 24, width: "80%" },
  row: { flexDirection: "row", gap: 12 },
  tile: { flex: 1, aspectRatio: 1, borderRadius: radius.card },
});
