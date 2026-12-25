import { useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { QrCode, ShieldCheck, Store, type LucideIcon } from "lucide-react-native";
import { Button } from "~/components/Button";
import { Wordmark } from "~/components/Screen";
import { markIntroSeen } from "~/lib/local-store";
import { colors, fonts } from "~/theme";

type Page = { Icon: LucideIcon; title: string; body: string };

// First launch only, before sign-in (decided by the user 2026-12-25). §8 voice: plain, no cheer.
const PAGES: Page[] = [
  {
    Icon: Store,
    title: "Buy, sell and meet people on campus.",
    body: "Students post what they're selling. Message the seller, agree a time, and pay them directly by MoMo or cash. Money never goes through SlydThru.",
  },
  {
    Icon: QrCode,
    title: "Get a receipt at the handover.",
    body: "When you collect an item, show the seller your code. They scan it and you both get a timestamped record. Confirmed handovers build a seller's reputation.",
  },
  {
    Icon: ShieldCheck,
    title: "See it before you pay.",
    body: "Meet somewhere public on campus. SlydThru can't refund money sent outside the app. If something feels wrong, report or block from the ⋯ menu.",
  },
];

/** Three short pages on what SlydThru is, how the handover works, and the safety rules. Swipe or tap Next. */
export default function Intro() {
  const [step, setStep] = useState(0);
  const { width } = useWindowDimensions();
  const pager = useRef<ScrollViewInstance>(null);
  const last = step === PAGES.length - 1;

  const onSwipe = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    setStep(Math.round(e.nativeEvent.contentOffset.x / width));
  const next = () => {
    pager.current?.scrollTo({ x: (step + 1) * width, animated: true });
    setStep(step + 1);
  };

  async function finish() {
    await markIntroSeen();
    router.replace("/sign-in");
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        <Wordmark />
        {!last && <Button label="Skip" variant="ghost" onPress={finish} />}
      </View>
      <ScrollView ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onSwipe} style={styles.pager}>
        {PAGES.map(({ Icon, title, body }) => (
          <View key={title} style={[styles.page, { width }]}>
            <Icon size={44} color={colors.ink} strokeWidth={1.8} />
            <Text style={styles.title} accessibilityRole="header">{title}</Text>
            <Text style={styles.body}>{body}</Text>
          </View>
        ))}
      </ScrollView>
      <View style={styles.bottom}>
        <View style={styles.dots} accessibilityLabel={`Page ${step + 1} of ${PAGES.length}`}>
          {PAGES.map((p, i) => <View key={p.title} style={[styles.dot, i === step && styles.dotOn]} />)}
        </View>
        <Button label={last ? "Get started" : "Next"} onPress={last ? finish : next} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 8, paddingHorizontal: 24 },
  pager: { flex: 1 },
  page: { justifyContent: "center", gap: 18, paddingHorizontal: 24 },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34, letterSpacing: -0.5, color: colors.ink },
  body: { fontFamily: fonts.sans, fontSize: 17, lineHeight: 25, color: colors.inkSoft },
  bottom: { gap: 20, paddingBottom: 16, paddingHorizontal: 24 },
  dots: { flexDirection: "row", gap: 8, justifyContent: "center" },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "rgba(28, 25, 23, 0.15)" },
  dotOn: { backgroundColor: colors.ink },
});
