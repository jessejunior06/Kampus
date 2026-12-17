"use client";
import { useRouter } from "next/navigation";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { exploreTabHref, type ExploreTab } from "@/lib/explore/people";

const LABELS = { Posts: "posts", People: "people" } as const satisfies Record<string, ExploreTab>;
type Label = keyof typeof LABELS;

/** Posts | People on /explore. Switching keeps the search text. */
export function ExploreTabs({ tab, q }: { tab: ExploreTab; q: string }) {
  const router = useRouter();
  const value: Label = tab === "people" ? "People" : "Posts";
  return (
    <SegmentedControl
      label="Search for"
      options={["Posts", "People"] as const}
      value={value}
      onChange={(label) => router.push(exploreTabHref(LABELS[label], q))}
    />
  );
}
