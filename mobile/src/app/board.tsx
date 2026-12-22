import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { BOARD_DAYS, boardEmptyMessage } from "@/lib/board/kinds";
import type { BoardKind } from "@/lib/posts/input";
import { SectionList } from "~/components/SectionList";
import { SegmentedControl } from "~/components/SegmentedControl";
import { loadBoard } from "~/lib/posting";

const KINDS = ["All", "Lost", "Found", "Notices"] as const;
const KIND_FOR: Record<(typeof KINDS)[number], BoardKind | null> = { All: null, Lost: "lost", Found: "found", Notices: "notice" };
const CAMPUS = ["All campuses", "My campus"] as const;

/** §9 /board: open lost, found and notice posts from the last 14 days (migration 31). */
export default function Board() {
  const [kindLabel, setKindLabel] = useState<(typeof KINDS)[number]>("All");
  const [campus, setCampus] = useState<(typeof CAMPUS)[number]>("All campuses");
  const kind = KIND_FOR[kindLabel];
  const mine = campus === "My campus";
  return (
    <SectionList
      title="Noticeboard" sub={`Lost something, found something, or have news for campus. Posts stay up for ${BOARD_DAYS} days.`}
      action={{ label: "Post a notice", onPress: () => router.push({ pathname: "/board/new", params: kind ? { kind } : {} }) }}
      filters={(
        <View style={styles.filters}>
          <SegmentedControl options={KINDS} value={kindLabel} onChange={setKindLabel} />
          <SegmentedControl options={CAMPUS} value={campus} onChange={setCampus} />
        </View>
      )}
      listKey={`${kindLabel}|${campus}`} load={() => loadBoard(kind, mine)} empty={boardEmptyMessage(kind, mine)}
    />
  );
}

const styles = StyleSheet.create({ filters: { gap: 10 } });
