"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ImagePicker } from "@/components/media/ImagePicker";
import { Button } from "@/components/ui/Button";
import { Field, INPUT_CLASS, SELECT_CLASS, TEXTAREA_CLASS } from "@/components/ui/Field";
import { NETWORK_ERROR } from "@/lib/post-json";
import { BODY_MAX, CATEGORIES, MAX_IMAGES, TITLE_MAX } from "@/lib/posts/input";
import { usePhotos } from "./usePhotos";

type Campus = { id: string; name: string };
type Props = { campuses: Campus[]; defaultCampusId: string; remaining: number };
type Done = { held: boolean; remaining: number };

function doneMessage({ held, remaining }: Done): string {
  if (held) return "Posted. We're checking your photos first, so it shows once an admin clears them.";
  return remaining > 0 ? `Posted. ${remaining} more today.` : "Posted. That's your last one for today.";
}

/** §9 /create form. Photos are re-encoded in the browser, then scanned on the server. */
export function CreatePostForm({ campuses, defaultCampusId, remaining }: Props) {
  const photos = usePhotos(MAX_IMAGES);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("");
  const [campusId, setCampusId] = useState(defaultCampusId);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData();
    Object.entries({ title, price, category, campusId, body }).forEach(([k, v]) => form.append(k, v));
    photos.photos.forEach((p, i) => form.append("images", new File([p.blob], `${i}.jpg`, { type: "image/jpeg" })));
    try {
      const res = await fetch("/api/posts", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error ?? NETWORK_ERROR);
      else setDone({ held: Boolean(data.held), remaining: Number(data.remaining ?? 0) });
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="mt-6 space-y-5">
        <p className="text-ink">{doneMessage(done)}</p>
        <div className="flex gap-2">
          {done.remaining > 0 && (
            <Button type="button" variant="outline" onClick={() => window.location.reload()}>
              Post something else
            </Button>
          )}
          <Link href="/" className="inline-flex h-10 items-center rounded-pill bg-ink px-5 text-[15px] font-medium text-paper">
            Back home
          </Link>
        </div>
      </div>
    );
  }

  const ready = photos.photos.length > 0 && title.trim() && category && campusId && !photos.preparing;

  return (
    <form onSubmit={submit} className="mt-6 space-y-5">
      <div className="space-y-1.5">
        <span className="text-sm font-medium">Photos</span>
        <ImagePicker photos={photos.photos} max={MAX_IMAGES} busy={photos.preparing} onPick={photos.add} onRemove={photos.remove} />
        <span className="block text-[13px] text-ink-soft">{photos.error ?? `1 to ${MAX_IMAGES} photos. The first one is the cover.`}</span>
      </div>
      <Field label="Title" hint={`${title.length}/${TITLE_MAX}`}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={TITLE_MAX} required className={INPUT_CLASS} />
      </Field>
      <Field label="Price" hint="Leave empty if it depends. Buyers will message you.">
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-[15px] text-ink-soft">GH₵</span>
          <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="0.00" className={`${INPUT_CLASS} pl-14 font-mono`} />
        </div>
      </Field>
      <Field label="Category">
        <select value={category} onChange={(e) => setCategory(e.target.value)} required className={SELECT_CLASS}>
          <option value="" disabled>Choose a category</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </Field>
      <Field label="Campus">
        <select value={campusId} onChange={(e) => setCampusId(e.target.value)} required className={SELECT_CLASS}>
          <option value="" disabled>Choose a campus</option>
          {campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Description" hint={`${body.length}/${BODY_MAX}`}>
        <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={BODY_MAX} rows={4} className={TEXTAREA_CLASS} />
      </Field>
      {error && <p role="alert" className="text-sm text-ink">{error}</p>}
      <p className="text-sm text-ink-soft">Posts remaining today: <span className="font-mono">{remaining}</span></p>
      <Button type="submit" size="lg" className="w-full" disabled={busy || !ready}>
        {busy ? "Posting" : "Post"}
      </Button>
    </form>
  );
}
