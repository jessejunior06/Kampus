import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { PriceTag } from "~/components/PriceTag";
import { Screen } from "~/components/Screen";
import { SignOutButton } from "~/components/SignOutButton";
import { loadAccount } from "~/lib/account";
import { colors, fonts } from "~/theme";

/** Placeholder until phase 2 brings the feed (docs/mobile-plan.md). */
export default function Home() {
  const [who, setWho] = useState<string | null>(null);
  useEffect(() => {
    loadAccount().then((s) => s.kind === "ready" && setWho(s.account.username ? `@${s.account.username}` : s.account.displayName));
  }, []);

  return (
    <Screen title="You're in" sub={who ? `Signed in as ${who}. The feed comes next.` : "The feed comes next."}>
      <View style={styles.card}>
        <Text style={styles.title}>Engineering maths textbook</Text>
        <PriceTag price={120} />
      </View>
      <SignOutButton />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 16, gap: 10 },
  title: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.ink },
});
