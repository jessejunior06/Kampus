"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { TEXTAREA_CLASS } from "@/components/ui/Field";
import { NETWORK_ERROR } from "@/lib/post-json";
import { BIO_MAX, normalizeBio } from "@/lib/profile/bio";

type Props = { initial: string | null; /** /style: no saving. */ live?: boolean };

async function saveBio(bio: string): Promise<{ bio?: string | null; error?: string }> {
  const res = await fetch("/api/profile/bio", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ bio }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { error: typeof data.error === "string" ? data.error : NETWORK_ERROR };
  return { bio: data.bio ?? null };
}

/** Your bio on /profile: shown as text, with a button to write or change it. */
export function BioEditor({ initial, live = true }: Props) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial ?? "");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null);
  const length = [...draft].length;

  function open() {
    setDraft(saved ?? "");
    setNote(null);
    setEditing(true);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const checked = normalizeBio(draft);
    if (!checked.ok) {
      setNote({ text: checked.error, error: true });
      return;
    }
    if (!live) return;
    setBusy(true);
    setNote(null);
    try {
      const result = await saveBio(draft);
      if (result.error) {
        setNote({ text: result.error, error: true });
        return;
      }
      setSaved(result.bio ?? null);
      setEditing(false);
      setNote({ text: result.bio ? "Saved." : "Bio removed.", error: false });
    } catch {
      setNote({ text: NETWORK_ERROR, error: true });
    } finally {
      setBusy(false);
    }
  }

  if (!editing) {
    return (
      <div className="space-y-2">
        {saved
          ? <p className="whitespace-pre-line break-words text-ink">{saved}</p>
          : <p className="text-sm text-ink-soft">No bio yet. Say what you study or sell.</p>}
        <div className="flex items-center gap-3">
          <Button size="sm" variant="outline" onClick={open}>{saved ? "Edit bio" : "Add a bio"}</Button>
          {note && <p role="status" className="text-sm text-ink-soft">{note.text}</p>}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <label htmlFor="bio" className="sr-only">Bio</label>
      <textarea id="bio" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={BIO_MAX}
        autoFocus placeholder="Level 300 CS. Thrift and braids on weekends."
        className={`${TEXTAREA_CLASS} min-h-24`} />
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[13px] text-ink-soft">{length}/{BIO_MAX}</span>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)} disabled={busy}>Cancel</Button>
          <Button type="submit" size="sm" disabled={busy || draft.trim() === (saved ?? "")}>
            {busy ? "Saving" : "Save"}
          </Button>
        </div>
      </div>
      {note && <p role="alert" className="text-sm text-ink">{note.text}</p>}
      <p className="text-[13px] text-ink-soft">No links or phone numbers. Add those as social links below.</p>
    </form>
  );
}
