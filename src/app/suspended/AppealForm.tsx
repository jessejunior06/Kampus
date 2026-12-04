"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, INPUT_CLASS } from "@/components/ui/Field";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";

const MAX_LENGTH = 2000;

/** §4: a suspended user's appeal, filed as an [APPEAL] report. */
export function AppealForm() {
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await postJson("/api/appeal", { text });
      if (res.ok) setSent(true);
      else setError(res.data.error ?? NETWORK_ERROR);
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return <p className="mt-8 text-ink">Appeal sent. An admin will read it with your account review.</p>;
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-4">
      <Field label="Your appeal" hint={`${text.length}/${MAX_LENGTH}`}>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_LENGTH}
          rows={5}
          required
          className={`${INPUT_CLASS} h-auto py-2`}
        />
      </Field>
      {error && (
        <p role="alert" className="text-sm text-ink">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={busy || text.trim().length === 0}>
        {busy ? "Sending" : "Send appeal"}
      </Button>
    </form>
  );
}
