"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { usePhotos } from "@/app/create/usePhotos";
import { ImagePicker } from "@/components/media/ImagePicker";
import { PostTextFields, type PostTextValues } from "@/components/posts/PostTextFields";
import { Button } from "@/components/ui/Button";
import { NETWORK_ERROR } from "@/lib/post-json";
import { WANTED_MAX_IMAGES } from "@/lib/posts/input";

type Props = { campuses: { id: string; name: string }[]; defaultCampusId: string; remaining: number };
type Done = { id: string; held: boolean };

/** Ask for something (migration 27). Photos are optional: a reference picture, at most 2. */
export function WantedForm({ campuses, defaultCampusId, remaining }: Props) {
  const photos = usePhotos(WANTED_MAX_IMAGES);
  const [values, setValues] = useState<PostTextValues>({ title: "", price: "", category: "", campusId: defaultCampusId, body: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.append("kind", "wanted");
    Object.entries(values).forEach(([k, v]) => form.append(k, v));
    photos.photos.forEach((p, i) => form.append("images", new File([p.blob], `${i}.jpg`, { type: "image/jpeg" })));
    try {
      const res = await fetch("/api/posts", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error ?? NETWORK_ERROR);
      else setDone({ id: String(data.id), held: Boolean(data.held) });
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="mt-6 space-y-5">
        <p className="text-ink">
          {done.held
            ? "Posted. We're checking your photos first, so it shows once an admin clears them."
            : "Posted. Sellers who have it can message you."}
        </p>
        <div className="flex gap-2">
          <Link href={`/posts/${done.id}`} className="inline-flex h-10 items-center rounded-pill border border-ink/20 px-5 text-[15px] font-medium">
            See your request
          </Link>
          <Link href="/wanted" className="inline-flex h-10 items-center rounded-pill bg-ink px-5 text-[15px] font-medium text-paper">
            Back to Looking for
          </Link>
        </div>
      </div>
    );
  }

  const ready = values.title.trim() && values.category && values.campusId && !photos.preparing;
  return (
    <form onSubmit={submit} className="mt-6 space-y-5">
      <PostTextFields wanted values={values} onChange={setValues} campuses={campuses} />
      <div className="space-y-1.5">
        <span className="text-sm font-medium">Photos (optional)</span>
        <ImagePicker photos={photos.photos} max={WANTED_MAX_IMAGES} busy={photos.preparing} onPick={photos.add} onRemove={photos.remove} />
        <span className="block text-[13px] text-ink-soft">{photos.error ?? `Up to ${WANTED_MAX_IMAGES}, if a picture helps.`}</span>
      </div>
      {error && <p role="alert" className="text-sm text-ink">{error}</p>}
      <p className="text-sm text-ink-soft">Requests remaining today: <span className="font-mono">{remaining}</span></p>
      <Button type="submit" size="lg" className="w-full" disabled={busy || !ready}>
        {busy ? "Posting" : "Post request"}
      </Button>
    </form>
  );
}
