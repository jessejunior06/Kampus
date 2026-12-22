import { Linking, StyleSheet, Text } from "react-native";
import { Button } from "~/components/Button";
import { Placeholder } from "~/components/Placeholder";
import { LIMIT_COPY, PostForm, PostGate } from "~/components/PostForm";
import { API_BASE } from "~/lib/api";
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
          Kampus sellers are confirmed students. Verifying with your student ID comes to the app in the next update. For now, verify on the Kampus website.
        </Text>
        <Button label="Verify on the website" variant="outline" onPress={() => void Linking.openURL(`${API_BASE}/verify`)} />
      </PostGate>
    );
  }
  if (info.remaining.offer === 0) return <PostGate title={TITLE}><Text style={styles.note}>{LIMIT_COPY.offer}</Text></PostGate>;
  return <PostForm title={TITLE} kind="offer" campusId={info.campusId} remaining={info.remaining.offer} />;
}

const styles = StyleSheet.create({
  note: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
});
