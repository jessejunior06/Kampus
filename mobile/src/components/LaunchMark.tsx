import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import { colors, fonts } from "~/theme";

/** Timings (ms) for the launch mark: the word rises in, the dot stamps down, a dashed rule prints across. */
const WORD_MS = 380;
const DOT_MS = 260;
const RULE_MS = 420;
const HOLD_MS = 200;
const DASH = 8;
const GAP = 5;
const DASHES = 17;
const RULE_WIDTH = DASHES * DASH + (DASHES - 1) * GAP;

/**
 * Shown on every cold start while the account loads (decided by the user 2026-12-25).
 * Printed-receipt feel (§8): no gradients or shadows; the orange dot is the one accent.
 * With Reduce Motion on, it shows still and finishes at once.
 */
export function LaunchMark({ onDone }: { onDone: () => void }) {
  const [word] = useState(() => new Animated.Value(0));
  const [dot] = useState(() => new Animated.Value(0));
  const [rule] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let anim: Animated.CompositeAnimation | undefined;
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (!live) return;
      if (reduced) {
        word.setValue(1); dot.setValue(1); rule.setValue(1);
        onDone();
        return;
      }
      const ease = Easing.out(Easing.cubic);
      anim = Animated.sequence([
        Animated.timing(word, { toValue: 1, duration: WORD_MS, easing: ease, useNativeDriver: true }),
        Animated.parallel([
          Animated.spring(dot, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
          Animated.timing(rule, { toValue: 1, duration: RULE_MS, delay: DOT_MS / 2, easing: ease, useNativeDriver: true }),
        ]),
        Animated.delay(HOLD_MS),
      ]);
      anim.start(({ finished }) => { if (finished && live) onDone(); });
    });
    return () => { live = false; anim?.stop(); };
    // Runs once per launch; onDone is read when the animation ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rise = word.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });
  const stamp = dot.interpolate({ inputRange: [0, 1], outputRange: [2.2, 1] });
  // A paper-coloured cover slides off the dashed rule, so it looks printed left to right.
  const reveal = rule.interpolate({ inputRange: [0, 1], outputRange: [0, RULE_WIDTH] });

  return (
    <View style={styles.wrap} accessible accessibilityRole="progressbar" accessibilityLabel="Loading SlydThru">
      <View style={styles.row}>
        <Animated.Text style={[styles.word, { opacity: word, transform: [{ translateY: rise }] }]}>SlydThru</Animated.Text>
        <Animated.Text style={[styles.word, styles.dot, { opacity: dot, transform: [{ scale: stamp }] }]}> .</Animated.Text>
      </View>
      <View style={styles.ruleBox}>
        <View style={styles.rule}>{Array.from({ length: DASHES }, (_, i) => <View key={i} style={styles.dash} />)}</View>
        <Animated.View style={[styles.cover, { transform: [{ translateX: reveal }] }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper, gap: 14 },
  row: { flexDirection: "row", alignItems: "baseline" },
  word: { fontFamily: fonts.display, fontSize: 48, letterSpacing: -1.5, color: colors.ink },
  dot: { color: colors.accent },
  ruleBox: { width: RULE_WIDTH, height: 2, overflow: "hidden" },
  rule: { flexDirection: "row", gap: GAP },
  dash: { width: DASH, height: 2, backgroundColor: "rgba(232, 93, 63, 0.5)" },
  cover: { position: "absolute", top: -2, bottom: -2, left: 0, width: RULE_WIDTH, backgroundColor: colors.paper },
});
