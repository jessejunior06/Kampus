"use client";
import { ImagePicker, type PickedPhoto } from "@/components/media/ImagePicker";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { ReportSheet } from "@/components/safety/ReportSheet";
import { MessageBubble } from "@/components/messages/MessageBubble";
import type { MessageView } from "@/lib/messages/views";

const FEEDS = ["Fresh", "Friends", "Popular", "Near me"] as const;

const CHAT_SAMPLES: MessageView[] = [
  { id: "s1", body: "Is the lamp still available?", mine: false, time: "14:02", createdAt: "", photo: null, replyTo: null },
  { id: "s2", body: "Yes. I can meet at the library at 4.", mine: true, time: "14:05", createdAt: "", photo: null,
    replyTo: { id: "s1", mine: false, text: "Is the lamp still available?" } },
  { id: "s3", body: "", mine: false, time: "10 Dec", createdAt: "", photo: "expired", replyTo: null },
];

/** Static chat bubbles: a reply quote and an expired photo. Reply shows which bubble was picked. */
export function ChatBubblesDemo() {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className="max-w-md space-y-2">
      <ul className="space-y-2">
        {CHAT_SAMPLES.map((m) => (
          <MessageBubble key={m.id} message={m} otherName="Ama" onReply={(msg) => setPicked(msg.body || "Photo")} />
        ))}
      </ul>
      {picked && <p className="text-sm text-ink-soft">Replying to: {picked}</p>}
    </div>
  );
}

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
