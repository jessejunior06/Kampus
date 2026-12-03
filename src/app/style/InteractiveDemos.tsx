"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { ReportSheet } from "@/components/safety/ReportSheet";

const FEEDS = ["Fresh", "Popular", "Near me"] as const;

export function FeedSwitcher() {
  const [feed, setFeed] = useState<(typeof FEEDS)[number]>("Fresh");
  return <SegmentedControl label="Feed" options={FEEDS} value={feed} onChange={setFeed} />;
}

export function ReportSheetDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>Open report sheet</Button>
      <ReportSheet open={open} onClose={() => setOpen(false)} onSubmit={() => setOpen(false)} />
    </>
  );
}
