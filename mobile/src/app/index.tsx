import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "~/components/Button";
import { PriceTag } from "~/components/PriceTag";
import { isConfigured } from "~/lib/supabase";
import { colors, fonts } from "~/theme";
import { budgetLabel } from "@/lib/wanted/budget";

/** Phase 0 (docs/mobile-plan.md): proves fonts, tokens and shared rules work. Sign-in is phase 1. */
export default function Home() {
  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.wordmark}>Kampus<Text style={styles.dot}> .</Text></Text>
      <View style={styles.card}>
        <Text style={styles.title}>Engineering maths textbook</Text>
        <PriceTag price={120} />
        {/* From the website's own rules (src/lib/wanted/budget.ts). */}
        <Text style={styles.mono}>{budgetLabel(100)}</Text>
      </View>
      <Text style={styles.body}>
        {isConfigured ? "Signing in comes next." : "Add the Supabase settings in mobile/.env.local to connect."}
      </Text>
      <Button label="Sign in" disabled />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper, paddingHorizontal: 20, paddingTop: 24, gap: 20 },
  wordmark: { fontFamily: fonts.display, fontSize: 32, color: colors.ink, letterSpacing: -0.5 },
  dot: { color: colors.accent },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 16, gap: 10 },
  title: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.ink },
  mono: { fontFamily: fonts.mono, fontSize: 14, color: colors.ink },
  body: { fontFamily: fonts.sans, fontSize: 16, color: colors.inkSoft },
});
