"use client";
import { ImagePicker, type PickedPhoto } from "@/components/media/ImagePicker";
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

const swatch = (hex: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="${hex}"/></svg>`)}`;

/** The /create photo picker with two sample photos; remove works, adding does nothing here. */
export function ImagePickerDemo() {
  const [photos, setPhotos] = useState<PickedPhoto[]>([
    { id: "a", url: swatch("#F2C6B5") },
    { id: "b", url: swatch("#57534E") },
  ]);
  return (
    <ImagePicker
      photos={photos}
      max={4}
      onPick={() => {}}
      onRemove={(id) => setPhotos((prev) => prev.filter((p) => p.id !== id))}
    />
  );
}
