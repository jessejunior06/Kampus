"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { usePhotos } from "@/app/create/usePhotos";
import { ImagePicker } from "@/components/media/ImagePicker";
import { Button } from "@/components/ui/Button";
import { NETWORK_ERROR } from "@/lib/post-json";

/** One photo of the document, re-encoded to JPEG in the browser (drops EXIF), then checked again on the server. */
export function VerifyForm() {
  const router = useRouter();
  const photos = usePhotos(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const photo = photos.photos[0];
    if (!photo) return;
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.append("document", new File([photo.blob], "document.jpg", { type: "image/jpeg" }));
    try {
      const res = await fetch("/api/verification", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? NETWORK_ERROR);
        return;
      }
      photos.clear();
      router.refresh();
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-5">
      <div className="space-y-1.5">
        <span className="text-sm font-medium">Student ID or enrollment letter</span>
        <div className="max-w-[160px]">
          <ImagePicker photos={photos.photos} max={1} busy={photos.preparing} onPick={photos.add} onRemove={photos.remove} />
        </div>
        <span className="block text-[13px] text-ink-soft">
          {photos.error ?? "A clear photo where your name and institution are readable."}
        </span>
      </div>
      {error && <p role="alert" className="text-sm text-ink">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={busy || photos.preparing || photos.photos.length === 0}>
        {busy ? "Sending" : "Submit for review"}
      </Button>
    </form>
  );
}
