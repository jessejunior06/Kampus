"use client";
import Image from "next/image";
import { ImagePlus, X } from "lucide-react";

export type PickedPhoto = { id: string; url: string };

type Props = {
  photos: PickedPhoto[];
  max: number;
  busy?: boolean;
  onPick: (files: File[]) => void;
  onRemove: (id: string) => void;
};

/** Square photo slots, camera or gallery (§9 /create). Border, not shadow. */
export function ImagePicker({ photos, max, busy = false, onPick, onRemove }: Props) {
  const canAdd = photos.length < max && !busy;
  return (
    <div className={max === 1 ? "grid grid-cols-1" : "grid grid-cols-4 gap-2"}>
      {photos.map((photo, i) => (
        <div key={photo.id} className="relative aspect-square overflow-hidden rounded-sm border border-ink/10">
          <Image src={photo.url} alt={`Photo ${i + 1}`} fill unoptimized className="object-cover" />
          <button
            type="button"
            onClick={() => onRemove(photo.id)}
            aria-label={`Remove photo ${i + 1}`}
            className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-pill bg-ink text-paper"
          >
            <X size={14} strokeWidth={2.4} />
          </button>
        </div>
      ))}
      {canAdd && (
        <label className="grid aspect-square cursor-pointer place-items-center rounded-sm border border-dashed border-ink/25 text-ink-soft hover:border-ink/50 hover:text-ink">
          <span className="flex flex-col items-center gap-1 text-xs">
            <ImagePlus size={20} strokeWidth={1.8} />
            Add photo
          </span>
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => {
              onPick(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />
        </label>
      )}
      {busy && (
        <div className="grid aspect-square place-items-center rounded-sm border border-ink/10 text-xs text-ink-soft">
          Preparing
        </div>
      )}
    </div>
  );
}
