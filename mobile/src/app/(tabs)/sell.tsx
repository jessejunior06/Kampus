import { StyleSheet, Text } from "react-native";
import { router } from "expo-router";
import { Button } from "~/components/Button";
import { Placeholder } from "~/components/Placeholder";
import { LIMIT_COPY, PostForm, PostGate } from "~/components/PostForm";
import { useCompose } from "~/lib/use-compose";
import { colors, fonts } from "~/theme";

const TITLE = "Sell something";

/** §9 /create: Tier 1 only, 3 posts per 24h. */
export default function Sell() {
  const { info, error } = useCompose();
  if (error) return <PostGate title={TITLE}><Text style={styles.note}>{error}</Text></PostGate>;
  if (!info) return <PostGate title={TITLE}><Placeholder label="Loading" /></PostGate>;
  if (info.tier < 1) {
    return (
      <PostGate title={TITLE}>
        <Text style={styles.note}>
          To start selling, verify with your student ID. We review it, then delete the file within 24 hours.
        </Text>
        <Button label="Verify with your student ID" onPress={() => router.push("/verify")} />
      </PostGate>
    );
  }
  if (info.remaining.offer === 0) return <PostGate title={TITLE}><Text style={styles.note}>{LIMIT_COPY.offer}</Text></PostGate>;
  return <PostForm title={TITLE} kind="offer" campusId={info.campusId} remaining={info.remaining.offer} />;
}

const styles = StyleSheet.create({
  note: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
});
