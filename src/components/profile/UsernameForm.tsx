"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";
import { checkUsername, USERNAME_CHANGE_DAYS, USERNAME_HINT, USERNAME_MAX } from "@/lib/profile/username";

const BOX = "flex h-11 w-full items-center rounded-sm border border-ink/10 bg-paper focus-within:border-ink/40";

type InputProps = { value: string; onChange: (value: string) => void; hint?: string; disabled?: boolean };

/** The @username text box, used at onboarding and in settings. Lowercases as you type. */
export function UsernameInput({ value, onChange, hint = USERNAME_HINT, disabled }: InputProps) {
  return (
    <Field label="Username" hint={hint}>
      <span className={BOX}>
        <span aria-hidden className="pl-3 font-mono text-ink-soft">@</span>
        <input
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/^@/, "").toLowerCase())}
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={USERNAME_MAX}
          required
          disabled={disabled}
          className="h-full min-w-0 flex-1 bg-transparent pl-0.5 pr-3 text-[15px] outline-none disabled:opacity-50"
        />
      </span>
    </Field>
  );
}

type Props = {
  initial: string | null;
  /** ISO time the username can next change, or null if it can change now. */
  nextChange: string | null;
  /** "pick": the one-time picker for older accounts, goes home after saving. "settings": stays. */
  mode: "pick" | "settings";
  /** /style: no saving. */
  live?: boolean;
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Sets or changes your @username (PUT /api/profile/username). */
export function UsernameForm({ initial, nextChange, mode, live = true }: Props) {
  const router = useRouter();
  const [saved, setSaved] = useState(initial);
  const [value, setValue] = useState(initial ?? "");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null);
  const [lockedUntil, setLockedUntil] = useState(mode === "settings" ? nextChange : null);
  const locked = lockedUntil !== null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const checked = checkUsername(value);
    if (!checked.ok) {
      setNote({ text: checked.error, error: true });
      return;
    }
    if (!live) return;
    setBusy(true);
    setNote(null);
    try {
      const res = await postJson("/api/profile/username", { username: checked.username }, "PUT");
      if (!res.ok) {
        setNote({ text: res.data.error ?? NETWORK_ERROR, error: true });
        return;
      }
      if (mode === "pick") {
        router.replace("/");
        router.refresh();
        return;
      }
      setSaved(checked.username);
      setLockedUntil(new Date(Date.now() + USERNAME_CHANGE_DAYS * 24 * 60 * 60 * 1000).toISOString());
      setNote({ text: "Saved.", error: false });
    } catch {
      setNote({ text: NETWORK_ERROR, error: true });
    } finally {
      setBusy(false);
    }
  }

  const hint = lockedUntil
    ? `You can change it again on ${formatDate(lockedUntil)}.`
    : mode === "settings" && saved
      ? `${USERNAME_HINT} You can change it once every ${USERNAME_CHANGE_DAYS} days.`
      : USERNAME_HINT;

  return (
    <form onSubmit={submit} className="space-y-3">
      <UsernameInput value={value} onChange={setValue} hint={hint} disabled={locked || busy} />
      {note && <p role={note.error ? "alert" : "status"} className="text-sm text-ink">{note.text}</p>}
      {!locked && (
        <Button type="submit" size={mode === "pick" ? "lg" : "sm"} className={mode === "pick" ? "w-full" : undefined}
          disabled={busy || value.trim() === "" || value === saved}>
          {busy ? "Saving" : mode === "pick" ? "Continue" : "Save username"}
        </Button>
      )}
    </form>
  );
}
