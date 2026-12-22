import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { boardKindLabel, parseBoardFilter } from "@/lib/board/kinds";
import { BOARD_KINDS, type BoardKind } from "@/lib/posts/input";
import { Placeholder } from "~/components/Placeholder";
import { LIMIT_COPY, PostForm, PostGate } from "~/components/PostForm";
import { SegmentedControl } from "~/components/SegmentedControl";
import { useCompose } from "~/lib/use-compose";
import { colors, fonts } from "~/theme";

const TITLE = "Post a notice";
const BACK = "Back to the noticeboard";
const LABELS = BOARD_KINDS.map(boardKindLabel);

/** /board/new (migration 31): Lost | Found | Notice, no price, 0 to 2 photos, 3 a day across the three. */
export default function NewBoardPost() {
  const params = useLocalSearchParams<{ kind?: string }>();
  const [kind, setKind] = useState<BoardKind>(parseBoardFilter(params.kind) ?? "lost");
  const { info, error } = useCompose();
  if (error) return <PostGate title={TITLE} back={BACK}><Text style={styles.note}>{error}</Text></PostGate>;
  if (!info) return <PostGate title={TITLE} back={BACK}><Placeholder label="Loading" /></PostGate>;
  if (info.cooldown) {
    return <PostGate title={TITLE} back={BACK}><Text style={styles.note}>New accounts wait a day before posting on the board, the same as for messages. {info.cooldown}</Text></PostGate>;
  }
  if (info.remaining.board === 0) return <PostGate title={TITLE} back={BACK}><Text style={styles.note}>{LIMIT_COPY.board}</Text></PostGate>;
  const pick = (label: string) => setKind(BOARD_KINDS[LABELS.indexOf(label)] ?? "lost");
  return (
    <PostForm title={TITLE} back={BACK} kind={kind} campusId={info.campusId} remaining={info.remaining.board}
      header={<SegmentedControl options={LABELS} value={boardKindLabel(kind)} onChange={pick} />} />
  );
}

const styles = StyleSheet.create({
  note: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
});
