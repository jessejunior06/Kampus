import { useState } from "react";
import { router } from "expo-router";
import { wantedEmptyMessage } from "@/lib/wanted/budget";
import { SectionList } from "~/components/SectionList";
import { SegmentedControl } from "~/components/SegmentedControl";
import { loadWanted } from "~/lib/posting";

const CAMPUS = ["All campuses", "My campus"] as const;

/** §9 /wanted: open "Looking for" requests, newest first (migration 27). */
export default function Wanted() {
  const [campus, setCampus] = useState<(typeof CAMPUS)[number]>("All campuses");
  const mine = campus === "My campus";
  return (
    <SectionList
      title="Looking for" sub="What students want. If you have it, tap “I have this” to message them."
      action={{ label: "Ask for something", onPress: () => router.push("/wanted/new") }}
      filters={<SegmentedControl options={CAMPUS} value={campus} onChange={setCampus} />}
      listKey={campus} load={() => loadWanted(mine)} empty={wantedEmptyMessage(mine)}
    />
  );
}
