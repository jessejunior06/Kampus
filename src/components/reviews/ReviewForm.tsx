"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";
import { RATINGS, REVIEW_BODY_MAX } from "@/lib/reviews/input";

type Props = { handoverId: string; otherName: string; revealOn: string; /** /style: no saving. */ live?: boolean };

/** Stars and one line about the other person in a confirmed handover (migration 28). */
export function ReviewForm({ handoverId, otherName, revealOn, live = true }: Props) {
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!live || rating === 0) return;
    setBusy(true);
    setError(null);
    const res = await postJson(`/api/handovers/${handoverId}/review`, { rating, body }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError(res?.data.error ?? NETWORK_ERROR);
      return;
    }
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm">How was it with {otherName}?</p>
      <div role="radiogroup" aria-label="Rating" className="flex gap-1">
        {RATINGS.map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
            onClick={() => setRating(n)}
            className={`h-10 w-10 rounded-sm border text-xl leading-none ${n <= rating ? "border-ink bg-ink text-paper" : "border-ink/15 text-ink-soft hover:border-ink/40"}`}>
            ★
          </button>
        ))}
      </div>
      <label className="block space-y-1.5">
        <span className="flex justify-between text-sm">
          <span>One line (optional)</span>
          <span className="font-mono text-xs text-ink-soft">{body.length}/{REVIEW_BODY_MAX}</span>
        </span>
        <input value={body} maxLength={REVIEW_BODY_MAX} onChange={(e) => setBody(e.target.value)}
          placeholder="On time, item as described."
          className="h-11 w-full rounded-sm border border-ink/15 bg-transparent px-3 text-[15px] outline-none focus:border-ink/40" />
      </label>
      {error && <p role="alert" className="text-sm text-ink">{error}</p>}
      <p className="text-[13px] text-ink-soft">
        {otherName} sees your review once they&apos;ve written theirs, or on {revealOn}. You can&apos;t change it later.
      </p>
      <Button type="submit" className="w-full" disabled={busy || rating === 0}>{busy ? "Saving" : "Post review"}</Button>
    </form>
  );
}
