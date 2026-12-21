"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { PostTextFields, type PostTextValues } from "@/components/posts/PostTextFields";
import { Button } from "@/components/ui/Button";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";

type Props = { postId: string; initial: PostTextValues; campuses: { id: string; name: string }[]; wanted?: boolean; board?: boolean };

/** Edit a post's text (migration 24). Photos stay: to change them, delete and post again. */
export function EditPostForm({ postId, initial, campuses, wanted = false, board = false }: Props) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await postJson(`/api/posts/${postId}`, values, "PATCH");
      if (!res.ok) {
        setError(res.data.error ?? NETWORK_ERROR);
        return;
      }
      router.push(`/posts/${postId}`);
      router.refresh();
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  const changed = JSON.stringify(values) !== JSON.stringify(initial);
  const ready = values.title.trim() && values.category && values.campusId;
  return (
    <form onSubmit={submit} className="mt-6 space-y-5">
      <PostTextFields values={values} onChange={setValues} campuses={campuses} wanted={wanted} board={board} />
      <p className="text-sm text-ink-soft">Photos can&apos;t be changed. Edited posts show &ldquo;Edited&rdquo; next to the time.</p>
      {error && <p role="alert" className="text-sm text-ink">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={busy || !ready || !changed}>
        {busy ? "Saving" : "Save changes"}
      </Button>
    </form>
  );
}
