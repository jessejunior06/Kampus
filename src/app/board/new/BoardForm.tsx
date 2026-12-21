"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { usePhotos } from "@/app/create/usePhotos";
import { ImagePicker } from "@/components/media/ImagePicker";
import { PostTextFields, type PostTextValues } from "@/components/posts/PostTextFields";
import { Button } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { BOARD_FORM, boardKindLabel } from "@/lib/board/kinds";
import { NETWORK_ERROR } from "@/lib/post-json";
import { BOARD_KINDS, WANTED_MAX_IMAGES, type BoardKind } from "@/lib/posts/input";

type Props = { campuses: { id: string; name: string }[]; defaultCampusId: string; remaining: number; initialKind: BoardKind };
type Done = { id: string; held: boolean };

const LABELS = BOARD_KINDS.map(boardKindLabel);

/** Post on the noticeboard (migration 31): Lost, Found or Notice; up to 2 photos; no price. */
export function BoardForm({ campuses, defaultCampusId, remaining, initialKind }: Props) {
  const photos = usePhotos(WANTED_MAX_IMAGES);
  const [kind, setKind] = useState<BoardKind>(initialKind);
  const [values, setValues] = useState<PostTextValues>({ title: "", price: "", category: "Other", campusId: defaultCampusId, body: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const copy = BOARD_FORM[kind];

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.append("kind", kind);
    form.append("title", values.title);
    form.append("body", values.body);
    form.append("campusId", values.campusId);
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
        <p className="text-ink">{done.held ? "Posted. We're checking your photos first, so it shows once an admin clears them." : copy.done}</p>
        <div className="flex gap-2">
          <Link href={`/posts/${done.id}`} className="inline-flex h-10 items-center rounded-pill border border-ink/20 px-5 text-[15px] font-medium">
            See your post
          </Link>
          <Link href="/board" className="inline-flex h-10 items-center rounded-pill bg-ink px-5 text-[15px] font-medium text-paper">
            Back to the board
          </Link>
        </div>
      </div>
    );
  }

  const ready = values.title.trim() && values.campusId && !photos.preparing;
  return (
    <form onSubmit={submit} className="mt-6 space-y-5">
      <SegmentedControl label="Kind of post" options={LABELS} value={boardKindLabel(kind)}
        onChange={(label) => setKind(BOARD_KINDS[LABELS.indexOf(label)] ?? "lost")} />
      <p className={kind === "found" ? "rounded-sm border border-ink/20 p-3 text-sm text-ink" : "text-sm text-ink-soft"}>{copy.note}</p>
      <PostTextFields board titleLabel={copy.title} values={values} onChange={setValues} campuses={campuses} />
      <div className="space-y-1.5">
        <span className="text-sm font-medium">Photos (optional)</span>
        <ImagePicker photos={photos.photos} max={WANTED_MAX_IMAGES} busy={photos.preparing} onPick={photos.add} onRemove={photos.remove} />
        <span className="block text-[13px] text-ink-soft">{photos.error ?? `Up to ${WANTED_MAX_IMAGES}, if a picture helps.`}</span>
      </div>
      {error && <p role="alert" className="text-sm text-ink">{error}</p>}
      <p className="text-sm text-ink-soft">Board posts remaining today: <span className="font-mono">{remaining}</span></p>
      <Button type="submit" size="lg" className="w-full" disabled={busy || !ready}>
        {busy ? "Posting" : "Post"}
      </Button>
    </form>
  );
}
