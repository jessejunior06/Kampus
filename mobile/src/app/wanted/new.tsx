import { StyleSheet, Text } from "react-native";
import { Placeholder } from "~/components/Placeholder";
import { LIMIT_COPY, PostForm, PostGate } from "~/components/PostForm";
import { useCompose } from "~/lib/use-compose";
import { colors, fonts } from "~/theme";

const TITLE = "Ask for something";
const BACK = "Back to Looking for";

/** /wanted/new (migration 27): anyone past their first day, 0 to 2 photos, 3 a day. */
export default function NewWanted() {
  const { info, error } = useCompose();
  if (error) return <PostGate title={TITLE} back={BACK}><Text style={styles.note}>{error}</Text></PostGate>;
  if (!info) return <PostGate title={TITLE} back={BACK}><Placeholder label="Loading" /></PostGate>;
  if (info.cooldown) {
    return <PostGate title={TITLE} back={BACK}><Text style={styles.note}>New accounts wait a day before posting requests, the same as for messages. {info.cooldown}</Text></PostGate>;
  }
  if (info.remaining.wanted === 0) return <PostGate title={TITLE} back={BACK}><Text style={styles.note}>{LIMIT_COPY.wanted}</Text></PostGate>;
  return <PostForm title={TITLE} back={BACK} kind="wanted" campusId={info.campusId} remaining={info.remaining.wanted} />;
}

const styles = StyleSheet.create({
  note: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
});
