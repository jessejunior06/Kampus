"use client";
import { useState, type FormEvent } from "react";
import { ReportButton } from "@/components/safety/ReportFlow";
import { Button } from "@/components/ui/Button";
import { INPUT_CLASS } from "@/components/ui/Field";
import { COMMENT_GENERIC_ERROR, COMMENT_MAX, type CommentView } from "@/lib/posts/engagement";

const DELETE_ERROR = "Couldn't delete that. Check your connection and try again.";

async function send(url: string, init: RequestInit): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  try {
    const res = await fetch(url, init);
    return { ok: res.ok, data: await res.json().catch(() => ({})) };
  } catch {
    return { ok: false, data: {} };
  }
}

function CommentItem({ comment, onDelete }: { comment: CommentView; onDelete: (id: string) => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <li className="space-y-1 border-b border-ink/10 py-3 last:border-0">
      <p className="flex items-baseline gap-2 text-sm">
        <span className="font-medium">{comment.authorName}</span>
        <span className="font-mono text-xs text-ink-soft">{comment.postedAgo}</span>
      </p>
      <p className="whitespace-pre-line break-words">{comment.body}</p>
      {!comment.mine && <ReportButton targetType="comment" targetId={comment.id} />}
      {comment.mine && (confirming ? (
        <p className="flex gap-3 text-sm">
          <span className="text-ink-soft">Delete this comment?</span>
          <button type="button" className="text-ink underline" onClick={() => void onDelete(comment.id)}>Delete</button>
          <button type="button" className="text-ink-soft" onClick={() => setConfirming(false)}>Keep</button>
        </p>
      ) : (
        <button type="button" className="text-sm text-ink-soft hover:text-ink" onClick={() => setConfirming(true)}>Delete</button>
      ))}
    </li>
  );
}

/** Comments under a post: oldest first, own comments deletable, 300 characters each. */
export function Comments({ postId, initial }: { postId: string; initial: CommentView[] }) {
  const [comments, setComments] = useState(initial);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { ok, data } = await send(`/api/posts/${postId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    });
    setBusy(false);
    if (!ok) return setError(typeof data.error === "string" ? data.error : COMMENT_GENERIC_ERROR);
    setComments((prev) => [...prev, data.comment as CommentView]);
    setBody("");
  }

  async function remove(id: string) {
    setError(null);
    const { ok } = await send(`/api/comments/${id}`, { method: "DELETE" });
    if (!ok) return setError(DELETE_ERROR);
    setComments((prev) => prev.filter((c) => c.id !== id));
  }

  return (
    <div className="space-y-4">
      {comments.length === 0 ? (
        <p className="text-ink-soft">No comments yet. Ask the seller something.</p>
      ) : (
        <ul>{comments.map((c) => <CommentItem key={c.id} comment={c} onDelete={remove} />)}</ul>
      )}
      <form onSubmit={submit} className="space-y-2">
        <label className="block space-y-1.5">
          <span className="flex justify-between text-sm font-medium">
            Add a comment
            <span className="font-mono text-xs font-normal text-ink-soft">{body.length}/{COMMENT_MAX}</span>
          </span>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={COMMENT_MAX} rows={3}
            className={`${INPUT_CLASS} h-auto py-2`} />
        </label>
        {error && <p role="alert" className="text-sm">{error}</p>}
        <Button type="submit" disabled={busy || !body.trim()}>{busy ? "Posting" : "Post comment"}</Button>
      </form>
    </div>
  );
}
